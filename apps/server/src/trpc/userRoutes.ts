import { eq } from "drizzle-orm";
import { db } from "../db/init";
import { users, kycRecords, userAgreements, CreateUserSchema, SubmitKycSchema } from "../db/schema";
import { router, publicProcedure, protectedProcedure, adminProcedure } from "./index";
import { logEvent } from "../lib/audit";
import { supabase, BUCKETS } from "../lib/supabase";
import { TRPCError } from "@trpc/server";
import z from "zod/v4";

export const userRouter = router({
  // ── Public: Register a new user after Supabase Auth sign-up ──────────────
  register: publicProcedure
    .input(CreateUserSchema)
    .mutation(async ({ input, ctx }) => {
      const existing = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.email, input.email))
        .limit(1);

      if (existing.length > 0) {
        throw new TRPCError({
          code: "CONFLICT",
          message: "A user with this email already exists.",
        });
      }

      const [user] = await db
        .insert(users)
        .values({
          email: input.email,
          username: input.username,
          displayName: input.displayName,
          phoneNumber: input.phoneNumber,
          supabaseId: input.supabaseId,
        })
        .returning();

      await logEvent({
        userId: user.id,
        action: "user.created",
        resourceType: "user",
        resourceId: user.id,
        ipAddress: ctx.ipAddress,
        metadata: { email: user.email },
      });

      return user;
    }),

  // ── Protected: Get logged-in user's profile ────────────────────────────────
  me: protectedProcedure.query(async ({ ctx }) => {
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, ctx.userId!))
      .limit(1);

    if (!user) throw new TRPCError({ code: "NOT_FOUND", message: "User not found." });
    return user;
  }),

  // ── Protected: Update phone verification status ────────────────────────────
  markPhoneVerified: protectedProcedure
    .input(
      z.object({
        method: z.enum(["telegram", "whatsapp", "email"]),
      })
    )
    .mutation(async ({ input, ctx }) => {
      await db
        .update(users)
        .set({
          isPhoneVerified: true,
          phoneVerificationMethod: input.method,
          updatedAt: new Date(),
        })
        .where(eq(users.id, ctx.userId!));

      return { success: true };
    }),

  // ── Protected: Submit KYC ──────────────────────────────────────────────────
  submitKyc: protectedProcedure
    .input(SubmitKycSchema)
    .mutation(async ({ input, ctx }) => {
      // Check if KYC already submitted
      const existing = await db
        .select({ id: kycRecords.id })
        .from(kycRecords)
        .where(eq(kycRecords.userId, ctx.userId!))
        .limit(1);

      if (existing.length > 0) {
        throw new TRPCError({
          code: "CONFLICT",
          message: "KYC has already been submitted. Contact support if you need to update it.",
        });
      }

      const [kyc] = await db
        .insert(kycRecords)
        .values({
          userId: ctx.userId!,
          govIdType: input.govIdType,
          govIdNumber: input.govIdNumber, // TODO: encrypt at rest using AES before inserting
          fullName: input.fullName,
          dateOfBirth: input.dateOfBirth,
          address: input.address,
          city: input.city,
          country: input.country,
        })
        .returning();

      // Update user KYC status to "submitted"
      await db
        .update(users)
        .set({ kycStatus: "submitted", updatedAt: new Date() })
        .where(eq(users.id, ctx.userId!));

      await logEvent({
        userId: ctx.userId,
        action: "kyc.submitted",
        resourceType: "kyc",
        resourceId: kyc.id,
        ipAddress: ctx.ipAddress,
      });

      return { success: true, kycId: kyc.id };
    }),

  // ── Protected: Generate a Supabase signed upload URL for KYC document ─────
  getKycUploadUrl: protectedProcedure
    .input(z.object({ fileType: z.string(), fileName: z.string() }))
    .mutation(async ({ input, ctx }) => {
      const path = `${ctx.userId}/${Date.now()}_${input.fileName}`;
      const { data, error } = await supabase.storage
        .from(BUCKETS.KYC_DOCS)
        .createSignedUploadUrl(path);

      if (error || !data) {
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Could not generate upload URL.",
        });
      }

      return { uploadUrl: data.signedUrl, path };
    }),

  // ── Protected: Generate a Supabase signed upload URL for avatar ───────────
  getAvatarUploadUrl: protectedProcedure
    .input(z.object({ fileType: z.string(), fileName: z.string() }))
    .mutation(async ({ input, ctx }) => {
      const path = `${ctx.userId}/avatar_${Date.now()}`;
      const { data, error } = await supabase.storage
        .from(BUCKETS.AVATARS)
        .createSignedUploadUrl(path);

      if (error || !data) {
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Could not generate upload URL.",
        });
      }

      return { uploadUrl: data.signedUrl, path };
    }),

  // ── Protected: Agree to terms ──────────────────────────────────────────────
  agreeToTerms: protectedProcedure
    .input(z.object({ termsVersionId: z.number() }))
    .mutation(async ({ input, ctx }) => {
      await db.insert(userAgreements).values({
        userId: ctx.userId!,
        termsVersionId: input.termsVersionId,
        ipAddress: ctx.ipAddress,
      });
      return { success: true };
    }),

  // ── Admin: Get all users ───────────────────────────────────────────────────
  adminGetAllUsers: adminProcedure
    .input(
      z.object({
        page: z.number().min(1).default(1),
        limit: z.number().min(1).max(100).default(20),
        kycStatus: z.enum(["pending", "submitted", "approved", "rejected"]).optional(),
      })
    )
    .query(async ({ input }) => {
      const offset = (input.page - 1) * input.limit;
      let query = db.select().from(users);
      const all = await query.limit(input.limit).offset(offset);
      return all;
    }),

  // ── Admin: Approve or reject KYC ──────────────────────────────────────────
  adminReviewKyc: adminProcedure
    .input(
      z.object({
        userId: z.string().uuid(),
        decision: z.enum(["approved", "rejected"]),
        notes: z.string().optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      await db
        .update(users)
        .set({ kycStatus: input.decision, updatedAt: new Date() })
        .where(eq(users.id, input.userId));

      await db
        .update(kycRecords)
        .set({
          adminNotes: input.notes,
          reviewedBy: ctx.userId!,
          reviewedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(kycRecords.userId, input.userId));

      await logEvent({
        userId: ctx.userId,
        action: input.decision === "approved" ? "kyc.approved" : "kyc.rejected",
        resourceType: "user",
        resourceId: input.userId,
        ipAddress: ctx.ipAddress,
        metadata: { decision: input.decision, notes: input.notes },
      });

      return { success: true };
    }),

  // ── Admin: Ban a user ──────────────────────────────────────────────────────
  adminBanUser: adminProcedure
    .input(z.object({ userId: z.string().uuid(), reason: z.string().min(10) }))
    .mutation(async ({ input, ctx }) => {
      await db
        .update(users)
        .set({ isBanned: true, banReason: input.reason, updatedAt: new Date() })
        .where(eq(users.id, input.userId));

      await logEvent({
        userId: ctx.userId,
        action: "user.banned",
        resourceType: "user",
        resourceId: input.userId,
        ipAddress: ctx.ipAddress,
        metadata: { reason: input.reason },
      });

      return { success: true };
    }),
});
