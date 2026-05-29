import { eq, and, desc } from "drizzle-orm";
import { db } from "../db/init";
import { messages, users, escrowTransactions, CreateMessageSchema } from "../db/schema";
import { router, protectedProcedure } from "./index";
import { TRPCError } from "@trpc/server";
import z from "zod/v4";

export const messageRouter = router({
  // ── Protected: Send a message (must be parties to a transaction) ───────────
  sendMessage: protectedProcedure
    .input(CreateMessageSchema)
    .mutation(async ({ input, ctx }) => {
      // If linked to a transaction, verify both parties
      if (input.transactionId) {
        const [escrow] = await db
          .select()
          .from(escrowTransactions)
          .where(eq(escrowTransactions.id, input.transactionId))
          .limit(1);

        if (!escrow) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Transaction not found." });
        }

        const isParty =
          escrow.buyerId === ctx.userId || escrow.sellerId === ctx.userId;
        if (!isParty) {
          throw new TRPCError({
            code: "FORBIDDEN",
            message: "You are not a party to this transaction.",
          });
        }

        // Prevent messaging after transaction is completed
        if (["released", "refunded"].includes(escrow.status)) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "This transaction is complete. Messaging is now closed.",
          });
        }
      }

      const [message] = await db
        .insert(messages)
        .values({
          transactionId: input.transactionId,
          senderId: ctx.userId!,
          receiverId: input.receiverId,
          content: input.content,
          // Messages are potential dispute evidence — never deletable
          isEvidence: !!input.transactionId,
        })
        .returning();

      return message;
    }),

  // ── Protected: Get conversation for a transaction ─────────────────────────
  getTransactionMessages: protectedProcedure
    .input(z.object({ transactionId: z.string().uuid() }))
    .query(async ({ input, ctx }) => {
      // Verify user is a party to this transaction
      const [escrow] = await db
        .select()
        .from(escrowTransactions)
        .where(eq(escrowTransactions.id, input.transactionId))
        .limit(1);

      if (!escrow) throw new TRPCError({ code: "NOT_FOUND" });

      if (escrow.buyerId !== ctx.userId && escrow.sellerId !== ctx.userId) {
        throw new TRPCError({ code: "FORBIDDEN" });
      }

      const msgs = await db
        .select({
          id: messages.id,
          content: messages.content,
          senderId: messages.senderId,
          status: messages.status,
          isEvidence: messages.isEvidence,
          sentAt: messages.sentAt,
          senderUsername: users.username,
          senderAvatarUrl: users.avatarUrl,
        })
        .from(messages)
        .innerJoin(users, eq(messages.senderId, users.id))
        .where(eq(messages.transactionId, input.transactionId))
        .orderBy(desc(messages.sentAt));

      return msgs;
    }),

  // ── Protected: Mark messages as read ──────────────────────────────────────
  markAsRead: protectedProcedure
    .input(z.object({ transactionId: z.string().uuid() }))
    .mutation(async ({ input, ctx }) => {
      await db
        .update(messages)
        .set({ status: "read", readAt: new Date() })
        .where(
          and(
            eq(messages.transactionId, input.transactionId),
            eq(messages.receiverId, ctx.userId!)
          )
        );

      return { success: true };
    }),
});
