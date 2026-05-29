import { eq, and } from "drizzle-orm";
import { db } from "../db/init";
import {
  escrowTransactions,
  accountListings,
  users,
  legalNotices,
  disputes,
  disputeEvidence,
} from "../db/schema";
import { router, protectedProcedure, adminProcedure } from "./index";
import { logEvent } from "../lib/audit";
import { createLegalNotice } from "../lib/legalNotice";
import { supabase, BUCKETS } from "../lib/supabase";
import { TRPCError } from "@trpc/server";
import z from "zod/v4";

const PLATFORM_FEE_PERCENT = 0.05; // 5% platform fee
const WARRANTY_PERCENT = 0.10;     // 10% held for 7-day warranty
const WARRANTY_DAYS = 7;

export const escrowRouter = router({
  // ── Protected: Initiate a purchase (creates escrow record) ────────────────
  initiatePurchase: protectedProcedure
    .input(z.object({ listingId: z.string().uuid() }))
    .mutation(async ({ input, ctx }) => {
      // Buyer KYC must be approved
      const [buyer] = await db
        .select({ kycStatus: users.kycStatus })
        .from(users)
        .where(eq(users.id, ctx.userId!))
        .limit(1);

      if (!buyer || buyer.kycStatus !== "approved") {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Your KYC must be approved to purchase an account.",
        });
      }

      const [listing] = await db
        .select()
        .from(accountListings)
        .where(
          and(
            eq(accountListings.id, input.listingId),
            eq(accountListings.status, "active")
          )
        )
        .limit(1);

      if (!listing) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Listing not found or no longer available." });
      }
      if (listing.sellerId === ctx.userId) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "You cannot buy your own listing." });
      }

      const amount = parseFloat(listing.price);
      const platformFee = parseFloat((amount * PLATFORM_FEE_PERCENT).toFixed(2));
      const warrantyAmount = parseFloat((amount * WARRANTY_PERCENT).toFixed(2));
      const sellerAmount = parseFloat((amount - platformFee).toFixed(2));

      const [escrow] = await db
        .insert(escrowTransactions)
        .values({
          listingId: listing.id,
          buyerId: ctx.userId!,
          sellerId: listing.sellerId,
          amount: String(amount),
          platformFee: String(platformFee),
          sellerAmount: String(sellerAmount),
          warrantyAmount: String(warrantyAmount),
          buyerIp: ctx.ipAddress,
          status: "created",
        })
        .returning();

      // Mark listing as "under_review" so it can't be double-sold
      await db
        .update(accountListings)
        .set({ status: "under_review", updatedAt: new Date() })
        .where(eq(accountListings.id, listing.id));

      await logEvent({
        userId: ctx.userId,
        action: "escrow.created",
        resourceType: "escrow",
        resourceId: escrow.id,
        ipAddress: ctx.ipAddress,
        metadata: { listingId: listing.id, amount, sellerId: listing.sellerId },
      });

      return { escrowId: escrow.id, amount, platformFee, sellerAmount };
    }),

  // ── Protected: Confirm Razorpay payment (called after webhook verifies) ───
  confirmPayment: protectedProcedure
    .input(
      z.object({
        escrowId: z.string().uuid(),
        razorpayOrderId: z.string(),
        razorpayPaymentId: z.string(),
        razorpaySignature: z.string(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      // TODO: Verify Razorpay signature here before marking as funded
      await db
        .update(escrowTransactions)
        .set({
          status: "funded",
          razorpayOrderId: input.razorpayOrderId,
          razorpayPaymentId: input.razorpayPaymentId,
          razorpaySignature: input.razorpaySignature,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(escrowTransactions.id, input.escrowId),
            eq(escrowTransactions.buyerId, ctx.userId!)
          )
        );

      // Generate the legal notice automatically after funding
      const [escrow] = await db
        .select()
        .from(escrowTransactions)
        .where(eq(escrowTransactions.id, input.escrowId))
        .limit(1);

      const [listing] = await db
        .select({ title: accountListings.title })
        .from(accountListings)
        .where(eq(accountListings.id, escrow.listingId))
        .limit(1);

      await createLegalNotice({
        transactionId: escrow.id,
        buyerId: escrow.buyerId,
        sellerId: escrow.sellerId,
        listingTitle: listing.title,
        amount: escrow.amount,
        currency: escrow.currency,
        buyerIp: escrow.buyerIp ?? ctx.ipAddress,
        sellerIp: escrow.sellerIp ?? "pending",
      });

      await logEvent({
        userId: ctx.userId,
        action: "escrow.funded",
        resourceType: "escrow",
        resourceId: input.escrowId,
        ipAddress: ctx.ipAddress,
        metadata: { razorpayPaymentId: input.razorpayPaymentId },
      });

      return { success: true };
    }),

  // ── Protected: Sign the legal notice (buyer or seller) ────────────────────
  signLegalNotice: protectedProcedure
    .input(z.object({ transactionId: z.string().uuid() }))
    .mutation(async ({ input, ctx }) => {
      const [notice] = await db
        .select()
        .from(legalNotices)
        .where(eq(legalNotices.transactionId, input.transactionId))
        .limit(1);

      if (!notice) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Legal notice not found." });
      }

      const isBuyer = notice.buyerId === ctx.userId;
      const isSeller = notice.sellerId === ctx.userId;

      if (!isBuyer && !isSeller) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Not a party to this transaction." });
      }

      const now = new Date();

      if (isBuyer && !notice.buyerSignedAt) {
        await db
          .update(legalNotices)
          .set({
            buyerSignedAt: now,
            buyerSignatureIp: ctx.ipAddress,
            signatureStatus:
              notice.sellerSignedAt ? "both_signed" : "buyer_signed",
          })
          .where(eq(legalNotices.id, notice.id));

        await logEvent({ userId: ctx.userId, action: "legal.buyer_signed", resourceType: "legal", resourceId: notice.id, ipAddress: ctx.ipAddress });
      }

      if (isSeller && !notice.sellerSignedAt) {
        await db
          .update(legalNotices)
          .set({
            sellerSignedAt: now,
            sellerSignatureIp: ctx.ipAddress,
            signatureStatus:
              notice.buyerSignedAt ? "both_signed" : "seller_signed",
          })
          .where(eq(legalNotices.id, notice.id));

        await logEvent({ userId: ctx.userId, action: "legal.seller_signed", resourceType: "legal", resourceId: notice.id, ipAddress: ctx.ipAddress });
      }

      return { success: true };
    }),

  // ── Protected: Seller submits encrypted account credentials ───────────────
  submitCredentials: protectedProcedure
    .input(
      z.object({
        escrowId: z.string().uuid(),
        // Credentials should be encrypted on the client with the buyer's public key
        credentialsEncrypted: z.string().min(10),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const [escrow] = await db
        .select()
        .from(escrowTransactions)
        .where(
          and(
            eq(escrowTransactions.id, input.escrowId),
            eq(escrowTransactions.sellerId, ctx.userId!)
          )
        )
        .limit(1);

      if (!escrow) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Transaction not found." });
      }
      if (escrow.status !== "funded") {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Funds must be confirmed before submitting credentials." });
      }

      // Verify both parties have signed
      const [notice] = await db
        .select({ signatureStatus: legalNotices.signatureStatus })
        .from(legalNotices)
        .where(eq(legalNotices.transactionId, escrow.id))
        .limit(1);

      if (!notice || notice.signatureStatus !== "both_signed") {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Both parties must sign the legal notice before credentials can be submitted.",
        });
      }

      await db
        .update(escrowTransactions)
        .set({
          status: "credentials_submitted",
          credentialsEncrypted: input.credentialsEncrypted,
          sellerIp: ctx.ipAddress,
          credentialsSubmittedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(escrowTransactions.id, input.escrowId));

      await logEvent({
        userId: ctx.userId,
        action: "escrow.credentials_submitted",
        resourceType: "escrow",
        resourceId: input.escrowId,
        ipAddress: ctx.ipAddress,
      });

      return { success: true };
    }),

  // ── Protected: Buyer confirms they have access ─────────────────────────────
  buyerConfirm: protectedProcedure
    .input(z.object({ escrowId: z.string().uuid() }))
    .mutation(async ({ input, ctx }) => {
      const [escrow] = await db
        .select()
        .from(escrowTransactions)
        .where(
          and(
            eq(escrowTransactions.id, input.escrowId),
            eq(escrowTransactions.buyerId, ctx.userId!)
          )
        )
        .limit(1);

      if (!escrow) throw new TRPCError({ code: "NOT_FOUND" });
      if (escrow.status !== "credentials_submitted") {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Seller must submit credentials first.",
        });
      }

      const warrantyHoldUntil = new Date();
      warrantyHoldUntil.setDate(warrantyHoldUntil.getDate() + WARRANTY_DAYS);

      await db
        .update(escrowTransactions)
        .set({
          status: "warranty_hold",
          buyerConfirmedAt: new Date(),
          warrantyHoldUntil,
          updatedAt: new Date(),
        })
        .where(eq(escrowTransactions.id, input.escrowId));

      // Mark listing as sold
      await db
        .update(accountListings)
        .set({ status: "sold", updatedAt: new Date() })
        .where(eq(accountListings.id, escrow.listingId));

      await logEvent({
        userId: ctx.userId,
        action: "escrow.buyer_confirmed",
        resourceType: "escrow",
        resourceId: input.escrowId,
        ipAddress: ctx.ipAddress,
        metadata: { warrantyHoldUntil: warrantyHoldUntil.toISOString() },
      });

      return { success: true, warrantyHoldUntil };
    }),

  // ── Protected: Release warranty funds after hold period (or manual early) ─
  releaseWarranty: protectedProcedure
    .input(z.object({ escrowId: z.string().uuid() }))
    .mutation(async ({ input, ctx }) => {
      const [escrow] = await db
        .select()
        .from(escrowTransactions)
        .where(eq(escrowTransactions.id, input.escrowId))
        .limit(1);

      if (!escrow) throw new TRPCError({ code: "NOT_FOUND" });
      if (escrow.status !== "warranty_hold") {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Not in warranty hold state." });
      }

      const now = new Date();
      const isWarrantyExpired =
        escrow.warrantyHoldUntil && now >= new Date(escrow.warrantyHoldUntil);
      const isBuyer = escrow.buyerId === ctx.userId;

      // Buyer can release early; only auto-release if warranty has expired
      if (!isBuyer && !isWarrantyExpired) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: `Warranty hold expires on ${escrow.warrantyHoldUntil?.toISOString()}. Only the buyer can release early.`,
        });
      }

      // TODO: Trigger Razorpay payout to seller for sellerAmount
      await db
        .update(escrowTransactions)
        .set({
          status: "released",
          releasedAt: now,
          warrantyReleasedAt: now,
          updatedAt: now,
        })
        .where(eq(escrowTransactions.id, input.escrowId));

      await logEvent({
        userId: ctx.userId,
        action: "escrow.released",
        resourceType: "escrow",
        resourceId: input.escrowId,
        ipAddress: ctx.ipAddress,
      });

      return { success: true };
    }),

  // ── Protected: Get my transaction details ─────────────────────────────────
  getMyTransaction: protectedProcedure
    .input(z.object({ escrowId: z.string().uuid() }))
    .query(async ({ input, ctx }) => {
      const [escrow] = await db
        .select()
        .from(escrowTransactions)
        .where(
          and(
            eq(escrowTransactions.id, input.escrowId)
          )
        )
        .limit(1);

      if (!escrow) throw new TRPCError({ code: "NOT_FOUND" });
      if (escrow.buyerId !== ctx.userId && escrow.sellerId !== ctx.userId) {
        throw new TRPCError({ code: "FORBIDDEN" });
      }

      // Strip sensitive fields for non-buyer
      const safeEscrow = {
        ...escrow,
        credentialsEncrypted:
          escrow.buyerId === ctx.userId ? escrow.credentialsEncrypted : "[HIDDEN]",
      };

      return safeEscrow;
    }),
});

// ─── Dispute Router ───────────────────────────────────────────────────────────

export const disputeRouter = router({
  // ── Protected: Raise a dispute ────────────────────────────────────────────
  raiseDispute: protectedProcedure
    .input(
      z.object({
        transactionId: z.string().uuid(),
        reason: z.string().min(20).max(2000),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const [escrow] = await db
        .select()
        .from(escrowTransactions)
        .where(eq(escrowTransactions.id, input.transactionId))
        .limit(1);

      if (!escrow) throw new TRPCError({ code: "NOT_FOUND" });

      const isBuyer = escrow.buyerId === ctx.userId;
      const isSeller = escrow.sellerId === ctx.userId;
      if (!isBuyer && !isSeller) {
        throw new TRPCError({ code: "FORBIDDEN" });
      }

      const respondentId = isBuyer ? escrow.sellerId : escrow.buyerId;

      const [dispute] = await db
        .insert(disputes)
        .values({
          transactionId: input.transactionId,
          raisedById: ctx.userId!,
          respondentId,
          reason: input.reason,
        })
        .returning();

      // Freeze the escrow
      await db
        .update(escrowTransactions)
        .set({ status: "disputed", updatedAt: new Date() })
        .where(eq(escrowTransactions.id, input.transactionId));

      await logEvent({
        userId: ctx.userId,
        action: "dispute.opened",
        resourceType: "dispute",
        resourceId: dispute.id,
        ipAddress: ctx.ipAddress,
        metadata: { transactionId: input.transactionId },
      });

      return { disputeId: dispute.id };
    }),

  // ── Protected: Submit evidence for a dispute ──────────────────────────────
  submitEvidence: protectedProcedure
    .input(
      z.object({
        disputeId: z.string().uuid(),
        description: z.string().min(10).max(2000),
        fileUrl: z.url().optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const [dispute] = await db
        .select()
        .from(disputes)
        .where(eq(disputes.id, input.disputeId))
        .limit(1);

      if (!dispute) throw new TRPCError({ code: "NOT_FOUND" });

      const isParty =
        dispute.raisedById === ctx.userId ||
        dispute.respondentId === ctx.userId;
      if (!isParty) throw new TRPCError({ code: "FORBIDDEN" });

      if (!["open", "evidence_collection"].includes(dispute.status)) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Evidence cannot be submitted at this stage.",
        });
      }

      const [evidence] = await db
        .insert(disputeEvidence)
        .values({
          disputeId: input.disputeId,
          submittedById: ctx.userId!,
          description: input.description,
          fileUrl: input.fileUrl,
        })
        .returning();

      // Move to evidence collection state
      if (dispute.status === "open") {
        await db
          .update(disputes)
          .set({ status: "evidence_collection", updatedAt: new Date() })
          .where(eq(disputes.id, input.disputeId));
      }

      return { evidenceId: evidence.id };
    }),

  // ── Protected: Get evidence upload URL ────────────────────────────────────
  getEvidenceUploadUrl: protectedProcedure
    .input(z.object({ disputeId: z.string().uuid(), fileName: z.string() }))
    .mutation(async ({ input, ctx }) => {
      const path = `${input.disputeId}/${ctx.userId}_${Date.now()}_${input.fileName}`;
      const { data, error } = await supabase.storage
        .from(BUCKETS.DISPUTE_EVIDENCE)
        .createSignedUploadUrl(path);

      if (error || !data) {
        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Upload URL generation failed." });
      }

      return { uploadUrl: data.signedUrl, path };
    }),

  // ── Admin: Resolve a dispute ──────────────────────────────────────────────
  adminResolveDispute: adminProcedure
    .input(
      z.object({
        disputeId: z.string().uuid(),
        decision: z.enum(["resolved_buyer", "resolved_seller"]),
        resolution: z.string().min(20),
        buyerRefundAmount: z.number().min(0),
        sellerReleaseAmount: z.number().min(0),
        adminNotes: z.string().optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const [dispute] = await db
        .select()
        .from(disputes)
        .where(eq(disputes.id, input.disputeId))
        .limit(1);

      if (!dispute) throw new TRPCError({ code: "NOT_FOUND" });

      await db
        .update(disputes)
        .set({
          status: input.decision,
          resolution: input.resolution,
          adminNotes: input.adminNotes,
          adminAssignedTo: ctx.userId!,
          buyerRefundAmount: String(input.buyerRefundAmount),
          sellerReleaseAmount: String(input.sellerReleaseAmount),
          resolvedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(disputes.id, input.disputeId));

      // Update escrow based on decision
      const escrowStatus =
        input.decision === "resolved_buyer" ? "refunded" : "released";

      await db
        .update(escrowTransactions)
        .set({ status: escrowStatus, updatedAt: new Date() })
        .where(eq(escrowTransactions.id, dispute.transactionId));

      // TODO: Trigger Razorpay refund/payout based on split amounts

      await logEvent({
        userId: ctx.userId,
        action: "dispute.resolved",
        resourceType: "dispute",
        resourceId: input.disputeId,
        ipAddress: ctx.ipAddress,
        metadata: { decision: input.decision },
      });

      return { success: true };
    }),
});
