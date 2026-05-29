import { eq, and } from "drizzle-orm";
import { db } from "../db/init";
import {
  accountListings,
  games,
  gameVariations,
  users,
  CreateListingSchema,
} from "../db/schema";
import { router, protectedProcedure, publicProcedure, adminProcedure } from "./index";
import { logEvent } from "../lib/audit";
import { supabase, BUCKETS } from "../lib/supabase";
import {
  createListingFeeOrder as createRazorpayOrder,
  verifyPaymentSignature,
  LISTING_FEE_INR,
} from "../lib/razorpay";
import { TRPCError } from "@trpc/server";
import z from "zod/v4";

export const accountRouter = router({
  // ── Public: List all active games ─────────────────────────────────────────
  getGames: publicProcedure.query(async () => {
    return db
      .select()
      .from(games)
      .where(eq(games.isActive, true));
  }),

  // ── Public: Get a game and its variation schema ────────────────────────────
  getGameWithVariations: publicProcedure
    .input(z.object({ gameId: z.string().uuid() }))
    .query(async ({ input }) => {
      const [game] = await db
        .select()
        .from(games)
        .where(eq(games.id, input.gameId))
        .limit(1);

      if (!game) throw new TRPCError({ code: "NOT_FOUND", message: "Game not found." });

      const variations = await db
        .select()
        .from(gameVariations)
        .where(eq(gameVariations.gameId, input.gameId));

      return { ...game, variations };
    }),

  // ── Public: Browse marketplace listings ───────────────────────────────────
  getListings: publicProcedure
    .input(
      z.object({
        gameId: z.string().uuid().optional(),
        minPrice: z.number().optional(),
        maxPrice: z.number().optional(),
        page: z.number().min(1).default(1),
        limit: z.number().min(1).max(50).default(20),
      })
    )
    .query(async ({ input }) => {
      const offset = (input.page - 1) * input.limit;
      const rows = await db
        .select({
          id: accountListings.id,
          title: accountListings.title,
          price: accountListings.price,
          currency: accountListings.currency,
          status: accountListings.status,
          gameVariationData: accountListings.gameVariationData,
          screenshotUrls: accountListings.screenshotUrls,
          viewCount: accountListings.viewCount,
          createdAt: accountListings.createdAt,
          gameName: games.name,
          gameSlug: games.slug,
          sellerUsername: users.username,
          sellerReputation: users.reputationScore,
        })
        .from(accountListings)
        .innerJoin(games, eq(accountListings.gameId, games.id))
        .innerJoin(users, eq(accountListings.sellerId, users.id))
        .where(
          and(
            eq(accountListings.status, "active"),
            input.gameId ? eq(accountListings.gameId, input.gameId) : undefined
          )
        )
        .limit(input.limit)
        .offset(offset);

      return rows;
    }),

  // ── Public: Get a single listing ───────────────────────────────────────────
  getListing: publicProcedure
    .input(z.object({ id: z.string().uuid() }))
    .query(async ({ input }) => {
      const [listing] = await db
        .select()
        .from(accountListings)
        .where(eq(accountListings.id, input.id))
        .limit(1);

      if (!listing) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Listing not found." });
      }

      // Increment view count (fire-and-forget)
      db.update(accountListings)
        .set({ viewCount: listing.viewCount + 1 })
        .where(eq(accountListings.id, input.id))
        .catch(() => {});

      return listing;
    }),

  // ── Protected: Create a new account listing ────────────────────────────────
  createListing: protectedProcedure
    .input(CreateListingSchema)
    .mutation(async ({ input, ctx }) => {
      // Must have approved KYC to sell
      const [userRecord] = await db
        .select({ kycStatus: users.kycStatus })
        .from(users)
        .where(eq(users.id, ctx.userId!))
        .limit(1);

      if (!userRecord || userRecord.kycStatus !== "approved") {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Your KYC must be approved before you can create a listing.",
        });
      }

      if (!input.recoveryEmailChanged || !input.twoFactorDisabled) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message:
            "You must complete the Account Security Checklist before listing (recovery email changed + 2FA disabled).",
        });
      }

      const [listing] = await db
        .insert(accountListings)
        .values({
          sellerId: ctx.userId!,
          gameId: input.gameId,
          title: input.title,
          description: input.description,
          price: String(input.price),
          gameVariationData: input.gameVariationData,
          screenshotUrls: input.screenshotUrls,
          securityChecklistCompleted: true,
          recoveryEmailChanged: input.recoveryEmailChanged,
          twoFactorDisabled: input.twoFactorDisabled,
        })
        .returning();

      await logEvent({
        userId: ctx.userId,
        action: "listing.created",
        resourceType: "listing",
        resourceId: listing.id,
        ipAddress: ctx.ipAddress,
        metadata: { gameId: input.gameId, price: input.price },
      });

      return listing;
    }),

  // ── Protected: Generate screenshot upload URL ──────────────────────────────
  getScreenshotUploadUrl: protectedProcedure
    .input(z.object({ listingId: z.string().uuid(), fileName: z.string() }))
    .mutation(async ({ input, ctx }) => {
      // Verify ownership
      const [listing] = await db
        .select({ sellerId: accountListings.sellerId })
        .from(accountListings)
        .where(eq(accountListings.id, input.listingId))
        .limit(1);

      if (!listing || listing.sellerId !== ctx.userId) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Not your listing." });
      }

      const path = `${input.listingId}/${Date.now()}_${input.fileName}`;
      const { data, error } = await supabase.storage
        .from(BUCKETS.ACCOUNT_SCREENSHOTS)
        .createSignedUploadUrl(path);

      if (error || !data) {
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Could not generate upload URL.",
        });
      }

      return { uploadUrl: data.signedUrl, path };
    }),

  // ── Protected: Remove own listing ─────────────────────────────────────────
  removeListing: protectedProcedure
    .input(z.object({ listingId: z.string().uuid() }))
    .mutation(async ({ input, ctx }) => {
      const [listing] = await db
        .select({ sellerId: accountListings.sellerId })
        .from(accountListings)
        .where(eq(accountListings.id, input.listingId))
        .limit(1);

      if (!listing || listing.sellerId !== ctx.userId) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Not your listing." });
      }

      await db
        .update(accountListings)
        .set({ status: "removed", updatedAt: new Date() })
        .where(eq(accountListings.id, input.listingId));

      await logEvent({
        userId: ctx.userId,
        action: "listing.removed",
        resourceType: "listing",
        resourceId: input.listingId,
        ipAddress: ctx.ipAddress,
      });

      return { success: true };
    }),

  // ── Admin: Add a new game ──────────────────────────────────────────────────
  adminCreateGame: adminProcedure
    .input(
      z.object({
        name: z.string().min(2).max(100),
        slug: z.string().min(2).max(100),
        description: z.string().optional(),
        platform: z.string().optional(),
        variations: z.array(
          z.object({
            key: z.string(),
            label: z.string(),
            valueType: z.enum(["integer", "string", "boolean"]),
            minValue: z.number().optional(),
            maxValue: z.number().optional(),
            possibleValues: z.array(z.string()).optional(),
            isRequired: z.boolean().default(false),
          })
        ).default([]),
      })
    )
    .mutation(async ({ input }) => {
      const [game] = await db
        .insert(games)
        .values({
          name: input.name,
          slug: input.slug,
          description: input.description,
          platform: input.platform,
        })
        .returning();

      if (input.variations.length > 0) {
        await db.insert(gameVariations).values(
          input.variations.map((v) => ({
            gameId: game.id,
            key: v.key,
            label: v.label,
            valueType: v.valueType,
            minValue: v.minValue,
            maxValue: v.maxValue,
            possibleValues: v.possibleValues,
            isRequired: v.isRequired,
          }))
        );
      }

      return game;
    }),

  // ── Protected: Create Razorpay order for ₹9 listing fee ──────────────────
  createListingFeeOrder: protectedProcedure
    .input(z.object({ listingId: z.string().uuid() }))
    .mutation(async ({ input, ctx }) => {
      // Verify the listing belongs to the caller and is still in draft
      const [listing] = await db
        .select({ sellerId: accountListings.sellerId, status: accountListings.status, listingFeePaid: accountListings.listingFeePaid })
        .from(accountListings)
        .where(eq(accountListings.id, input.listingId))
        .limit(1);

      if (!listing) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Listing not found." });
      }
      if (listing.sellerId !== ctx.userId) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Not your listing." });
      }
      if (listing.listingFeePaid) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Listing fee already paid — listing is active." });
      }

      const order = await createRazorpayOrder(input.listingId);

      // Persist the order ID so we can verify it on confirmation
      await db
        .update(accountListings)
        .set({ listingFeeOrderId: order.orderId, updatedAt: new Date() })
        .where(eq(accountListings.id, input.listingId));

      await logEvent({
        userId: ctx.userId,
        action: "listing.created", // re-use event; metadata distinguishes step
        resourceType: "listing",
        resourceId: input.listingId,
        ipAddress: ctx.ipAddress,
        metadata: { step: "listing_fee_order_created", orderId: order.orderId, amountInr: LISTING_FEE_INR },
      });

      return {
        orderId: order.orderId,
        amount: order.amount,          // in paise
        amountInr: LISTING_FEE_INR,    // ₹9
        currency: order.currency,
        keyId: process.env.RAZORPAY_KEY_ID ?? "",
      };
    }),

  // ── Protected: Confirm listing fee payment (activate listing) ────────────
  confirmListingFee: protectedProcedure
    .input(
      z.object({
        listingId: z.string().uuid(),
        razorpayOrderId: z.string(),
        razorpayPaymentId: z.string(),
        razorpaySignature: z.string(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const [listing] = await db
        .select()
        .from(accountListings)
        .where(
          and(
            eq(accountListings.id, input.listingId),
            eq(accountListings.sellerId, ctx.userId!)
          )
        )
        .limit(1);

      if (!listing) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Listing not found." });
      }
      if (listing.listingFeePaid) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Listing is already active." });
      }
      // Verify the stored order ID matches what Razorpay sent back
      if (listing.listingFeeOrderId !== input.razorpayOrderId) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Order ID mismatch — payment cannot be verified.",
        });
      }

      // HMAC-SHA256 verification — prevents fake payment confirmations
      try {
        verifyPaymentSignature({
          orderId: input.razorpayOrderId,
          paymentId: input.razorpayPaymentId,
          signature: input.razorpaySignature,
        });
      } catch {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Payment signature invalid. Do not attempt to bypass payment.",
        });
      }

      // Payment verified — activate the listing
      await db
        .update(accountListings)
        .set({
          status: "active",
          listingFeePaid: true,
          listingFeePaymentId: input.razorpayPaymentId,
          listingFeePaidAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(accountListings.id, input.listingId));

      await logEvent({
        userId: ctx.userId,
        action: "listing.created",
        resourceType: "listing",
        resourceId: input.listingId,
        ipAddress: ctx.ipAddress,
        metadata: {
          step: "listing_fee_paid",
          paymentId: input.razorpayPaymentId,
          amountInr: LISTING_FEE_INR,
        },
      });

      return { success: true, listingId: input.listingId };
    }),
});
