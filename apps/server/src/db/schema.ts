import {
  boolean,
  decimal,
  index,
  integer,
  pgEnum,
  pgTable,
  serial,
  text,
  timestamp,
  uuid,
  varchar,
  jsonb,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { z } from "zod/v4";

// ─── Enums ────────────────────────────────────────────────────────────────────

export const userRoleEnum = pgEnum("user_role", ["buyer", "seller", "admin"]);
export const kycStatusEnum = pgEnum("kyc_status", [
  "pending",
  "submitted",
  "approved",
  "rejected",
]);
export const listingStatusEnum = pgEnum("listing_status", [
  "draft",
  "active",
  "under_review",
  "sold",
  "removed",
]);
export const escrowStatusEnum = pgEnum("escrow_status", [
  "created",
  "funded",
  "credentials_submitted",
  "buyer_confirmed",
  "warranty_hold",
  "released",
  "refunded",
  "disputed",
]);
export const disputeStatusEnum = pgEnum("dispute_status", [
  "open",
  "evidence_collection",
  "under_review",
  "resolved_buyer",
  "resolved_seller",
  "closed",
]);
export const messageStatusEnum = pgEnum("message_status", [
  "sent",
  "delivered",
  "read",
]);
export const legalSignatureStatusEnum = pgEnum("legal_signature_status", [
  "pending",
  "buyer_signed",
  "seller_signed",
  "both_signed",
]);
export const verificationMethodEnum = pgEnum("verification_method", [
  "telegram",
  "whatsapp",
  "email",
]);

// ─── Users ────────────────────────────────────────────────────────────────────

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    supabaseId: varchar("supabase_id", { length: 255 }).unique(),
    email: varchar("email", { length: 255 }).notNull().unique(),
    username: varchar("username", { length: 50 }).notNull().unique(),
    displayName: varchar("display_name", { length: 100 }),
    avatarUrl: text("avatar_url"), // Supabase Storage URL
    role: userRoleEnum("role").notNull().default("buyer"),
    kycStatus: kycStatusEnum("kyc_status").notNull().default("pending"),
    phoneNumber: varchar("phone_number", { length: 20 }),
    isPhoneVerified: boolean("is_phone_verified").notNull().default(false),
    phoneVerificationMethod: verificationMethodEnum(
      "phone_verification_method"
    ),
    isBanned: boolean("is_banned").notNull().default(false),
    banReason: text("ban_reason"),
    totalSales: integer("total_sales").notNull().default(0),
    totalPurchases: integer("total_purchases").notNull().default(0),
    reputationScore: decimal("reputation_score", {
      precision: 4,
      scale: 2,
    }).default("5.00"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [index("users_email_idx").on(t.email), index("users_role_idx").on(t.role)]
);

// ─── KYC Records ──────────────────────────────────────────────────────────────

export const kycRecords = pgTable("kyc_records", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  govIdType: varchar("gov_id_type", { length: 50 }).notNull(), // "aadhaar", "passport", "pan", etc.
  govIdNumber: varchar("gov_id_number", { length: 100 }).notNull(), // stored encrypted
  fullName: varchar("full_name", { length: 200 }).notNull(),
  dateOfBirth: varchar("date_of_birth", { length: 20 }).notNull(),
  address: text("address").notNull(),
  city: varchar("city", { length: 100 }).notNull(),
  country: varchar("country", { length: 100 }).notNull().default("India"),
  govIdDocUrl: text("gov_id_doc_url"), // Supabase Storage URL for KYC document
  selfieUrl: text("selfie_url"), // Supabase Storage URL for selfie
  adminNotes: text("admin_notes"),
  reviewedBy: uuid("reviewed_by").references(() => users.id),
  reviewedAt: timestamp("reviewed_at"),
  submittedAt: timestamp("submitted_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// ─── Games & Variations ───────────────────────────────────────────────────────

export const games = pgTable("games", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: varchar("name", { length: 100 }).notNull().unique(), // "PUBG", "Steam", "FreeFire"
  slug: varchar("slug", { length: 100 }).notNull().unique(),
  description: text("description"),
  iconUrl: text("icon_url"), // Supabase Storage URL
  bannerUrl: text("banner_url"), // Supabase Storage URL
  platform: varchar("platform", { length: 50 }), // "mobile", "pc", "console", "multi"
  isActive: boolean("is_active").notNull().default(true),
  variationSchema: jsonb("variation_schema"), // e.g. [{key:"town_hall_level", label:"Town Hall", type:"integer", min:1,max:16}]
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const gameVariations = pgTable("game_variations", {
  id: uuid("id").primaryKey().defaultRandom(),
  gameId: uuid("game_id")
    .notNull()
    .references(() => games.id, { onDelete: "cascade" }),
  key: varchar("key", { length: 100 }).notNull(),   // e.g. "town_hall_level"
  label: varchar("label", { length: 100 }).notNull(), // e.g. "Town Hall Level"
  valueType: varchar("value_type", { length: 20 }).notNull(), // "integer", "string", "boolean"
  minValue: integer("min_value"),
  maxValue: integer("max_value"),
  possibleValues: jsonb("possible_values"), // ["Bronze","Silver","Gold"] for enum types
  isRequired: boolean("is_required").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// ─── Account Listings ─────────────────────────────────────────────────────────

export const accountListings = pgTable(
  "account_listings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    sellerId: uuid("seller_id")
      .notNull()
      .references(() => users.id),
    gameId: uuid("game_id")
      .notNull()
      .references(() => games.id),
    title: varchar("title", { length: 200 }).notNull(),
    description: text("description").notNull(),
    price: decimal("price", { precision: 10, scale: 2 }).notNull(),
    currency: varchar("currency", { length: 10 }).notNull().default("INR"),
    status: listingStatusEnum("status").notNull().default("draft"),
    // Dynamic game-specific fields (e.g. {town_hall_level: 14, trophies: 5000})
    gameVariationData: jsonb("game_variation_data").notNull().default({}),
    screenshotUrls: jsonb("screenshot_urls").default([]),  // Supabase Storage URLs
    // Security checklist before listing
    securityChecklistCompleted: boolean("security_checklist_completed")
      .notNull()
      .default(false),
    recoveryEmailChanged: boolean("recovery_email_changed")
      .notNull()
      .default(false),
    twoFactorDisabled: boolean("two_factor_disabled")
      .notNull()
      .default(false),
    viewCount: integer("view_count").notNull().default(0),
    // ₹9 Listing fee — listing goes "active" only after this is paid
    listingFeePaid: boolean("listing_fee_paid").notNull().default(false),
    listingFeeOrderId: varchar("listing_fee_order_id", { length: 255 }),
    listingFeePaymentId: varchar("listing_fee_payment_id", { length: 255 }),
    listingFeePaidAt: timestamp("listing_fee_paid_at"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [
    index("listings_seller_idx").on(t.sellerId),
    index("listings_game_idx").on(t.gameId),
    index("listings_status_idx").on(t.status),
  ]
);

// ─── Escrow Transactions ──────────────────────────────────────────────────────

export const escrowTransactions = pgTable(
  "escrow_transactions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    listingId: uuid("listing_id")
      .notNull()
      .references(() => accountListings.id),
    buyerId: uuid("buyer_id")
      .notNull()
      .references(() => users.id),
    sellerId: uuid("seller_id")
      .notNull()
      .references(() => users.id),
    amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
    platformFee: decimal("platform_fee", { precision: 10, scale: 2 }).notNull(),
    sellerAmount: decimal("seller_amount", { precision: 10, scale: 2 }).notNull(),
    currency: varchar("currency", { length: 10 }).notNull().default("INR"),
    status: escrowStatusEnum("status").notNull().default("created"),
    razorpayOrderId: varchar("razorpay_order_id", { length: 255 }),
    razorpayPaymentId: varchar("razorpay_payment_id", { length: 255 }),
    razorpaySignature: varchar("razorpay_signature", { length: 500 }),
    // Game credentials provided by seller (encrypted)
    credentialsEncrypted: text("credentials_encrypted"),
    credentialsSubmittedAt: timestamp("credentials_submitted_at"),
    buyerConfirmedAt: timestamp("buyer_confirmed_at"),
    // Warranty: hold X% for 7 days after buyer confirms
    warrantyAmount: decimal("warranty_amount", { precision: 10, scale: 2 }),
    warrantyHoldUntil: timestamp("warranty_hold_until"),
    warrantyReleasedAt: timestamp("warranty_released_at"),
    // Release tracking
    releasedAt: timestamp("released_at"),
    refundedAt: timestamp("refunded_at"),
    // Buyer/seller IP at time of transaction
    buyerIp: varchar("buyer_ip", { length: 45 }),
    sellerIp: varchar("seller_ip", { length: 45 }),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [
    index("escrow_buyer_idx").on(t.buyerId),
    index("escrow_seller_idx").on(t.sellerId),
    index("escrow_status_idx").on(t.status),
  ]
);

// ─── Legal Notices ────────────────────────────────────────────────────────────

export const legalNotices = pgTable("legal_notices", {
  id: uuid("id").primaryKey().defaultRandom(),
  transactionId: uuid("transaction_id")
    .notNull()
    .references(() => escrowTransactions.id),
  buyerId: uuid("buyer_id")
    .notNull()
    .references(() => users.id),
  sellerId: uuid("seller_id")
    .notNull()
    .references(() => users.id),
  pdfUrl: text("pdf_url"), // Supabase Storage URL for generated PDF
  noticeContent: text("notice_content").notNull(), // Full text of the legal notice
  signatureStatus: legalSignatureStatusEnum("signature_status")
    .notNull()
    .default("pending"),
  buyerSignedAt: timestamp("buyer_signed_at"),
  buyerSignatureIp: varchar("buyer_signature_ip", { length: 45 }),
  sellerSignedAt: timestamp("seller_signed_at"),
  sellerSignatureIp: varchar("seller_signature_ip", { length: 45 }),
  // Metadata embedded in the notice
  buyerKycSnapshot: jsonb("buyer_kyc_snapshot"), // snapshot of buyer KYC at time of signing
  sellerKycSnapshot: jsonb("seller_kyc_snapshot"),
  generatedAt: timestamp("generated_at").notNull().defaultNow(),
});

// ─── Terms of Service Agreements ──────────────────────────────────────────────

export const termsVersions = pgTable("terms_versions", {
  id: serial("id").primaryKey(),
  version: varchar("version", { length: 20 }).notNull().unique(), // e.g. "1.0.0"
  type: varchar("type", { length: 50 }).notNull(), // "terms_of_service" | "privacy_policy"
  content: text("content").notNull(),
  effectiveDate: timestamp("effective_date").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const userAgreements = pgTable("user_agreements", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  termsVersionId: integer("terms_version_id")
    .notNull()
    .references(() => termsVersions.id),
  agreedAt: timestamp("agreed_at").notNull().defaultNow(),
  ipAddress: varchar("ip_address", { length: 45 }),
  userAgent: text("user_agent"),
});

// ─── Disputes ─────────────────────────────────────────────────────────────────

export const disputes = pgTable(
  "disputes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    transactionId: uuid("transaction_id")
      .notNull()
      .references(() => escrowTransactions.id),
    raisedById: uuid("raised_by_id")
      .notNull()
      .references(() => users.id),
    respondentId: uuid("respondent_id")
      .notNull()
      .references(() => users.id),
    reason: text("reason").notNull(),
    status: disputeStatusEnum("status").notNull().default("open"),
    adminAssignedTo: uuid("admin_assigned_to").references(() => users.id),
    adminNotes: text("admin_notes"),
    resolution: text("resolution"),
    // Fund redistribution result
    buyerRefundAmount: decimal("buyer_refund_amount", {
      precision: 10,
      scale: 2,
    }),
    sellerReleaseAmount: decimal("seller_release_amount", {
      precision: 10,
      scale: 2,
    }),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    resolvedAt: timestamp("resolved_at"),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [
    index("disputes_transaction_idx").on(t.transactionId),
    index("disputes_status_idx").on(t.status),
  ]
);

export const disputeEvidence = pgTable("dispute_evidence", {
  id: uuid("id").primaryKey().defaultRandom(),
  disputeId: uuid("dispute_id")
    .notNull()
    .references(() => disputes.id, { onDelete: "cascade" }),
  submittedById: uuid("submitted_by_id")
    .notNull()
    .references(() => users.id),
  fileUrl: text("file_url"), // Supabase Storage URL for evidence screenshot/video
  description: text("description").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// ─── Messages (On-Platform Chat) ──────────────────────────────────────────────

export const messages = pgTable(
  "messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    transactionId: uuid("transaction_id").references(
      () => escrowTransactions.id
    ),
    senderId: uuid("sender_id")
      .notNull()
      .references(() => users.id),
    receiverId: uuid("receiver_id")
      .notNull()
      .references(() => users.id),
    content: text("content").notNull(),
    status: messageStatusEnum("status").notNull().default("sent"),
    // We never delete messages — they are evidence for disputes
    isEvidence: boolean("is_evidence").notNull().default(false),
    sentAt: timestamp("sent_at").notNull().defaultNow(),
    readAt: timestamp("read_at"),
  },
  (t) => [
    index("messages_transaction_idx").on(t.transactionId),
    index("messages_sender_idx").on(t.senderId),
    index("messages_receiver_idx").on(t.receiverId),
  ]
);

// ─── Audit / Event Logs ───────────────────────────────────────────────────────

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").references(() => users.id),
    action: varchar("action", { length: 100 }).notNull(), // e.g. "escrow.funded", "kyc.approved"
    resourceType: varchar("resource_type", { length: 50 }), // e.g. "escrow", "user", "listing"
    resourceId: uuid("resource_id"),
    metadata: jsonb("metadata"), // Any additional data
    ipAddress: varchar("ip_address", { length: 45 }),
    userAgent: text("user_agent"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [
    index("audit_user_idx").on(t.userId),
    index("audit_action_idx").on(t.action),
    index("audit_resource_idx").on(t.resourceType, t.resourceId),
  ]
);

// ─── Relations ────────────────────────────────────────────────────────────────

export const usersRelations = relations(users, ({ many, one }) => ({
  kycRecord: one(kycRecords, {
    fields: [users.id],
    references: [kycRecords.userId],
  }),
  listings: many(accountListings),
  buyerTransactions: many(escrowTransactions, { relationName: "buyer" }),
  sellerTransactions: many(escrowTransactions, { relationName: "seller" }),
  sentMessages: many(messages, { relationName: "sender" }),
  receivedMessages: many(messages, { relationName: "receiver" }),
  agreements: many(userAgreements),
}));

export const listingsRelations = relations(accountListings, ({ one }) => ({
  seller: one(users, {
    fields: [accountListings.sellerId],
    references: [users.id],
  }),
  game: one(games, {
    fields: [accountListings.gameId],
    references: [games.id],
  }),
}));

export const escrowRelations = relations(
  escrowTransactions,
  ({ one, many }) => ({
    listing: one(accountListings, {
      fields: [escrowTransactions.listingId],
      references: [accountListings.id],
    }),
    buyer: one(users, {
      fields: [escrowTransactions.buyerId],
      references: [users.id],
      relationName: "buyer",
    }),
    seller: one(users, {
      fields: [escrowTransactions.sellerId],
      references: [users.id],
      relationName: "seller",
    }),
    legalNotice: one(legalNotices, {
      fields: [escrowTransactions.id],
      references: [legalNotices.transactionId],
    }),
    dispute: one(disputes, {
      fields: [escrowTransactions.id],
      references: [disputes.transactionId],
    }),
    messages: many(messages),
  })
);

export const gamesRelations = relations(games, ({ many }) => ({
  variations: many(gameVariations),
  listings: many(accountListings),
}));

export const gameVariationsRelations = relations(
  gameVariations,
  ({ one }) => ({
    game: one(games, {
      fields: [gameVariations.gameId],
      references: [games.id],
    }),
  })
);

export const disputeRelations = relations(disputes, ({ one, many }) => ({
  transaction: one(escrowTransactions, {
    fields: [disputes.transactionId],
    references: [escrowTransactions.id],
  }),
  raisedBy: one(users, {
    fields: [disputes.raisedById],
    references: [users.id],
    relationName: "raisedBy",
  }),
  evidence: many(disputeEvidence),
}));

// ─── Zod Validation Schemas ───────────────────────────────────────────────────

export const CreateUserSchema = z.object({
  email: z.email(),
  username: z.string().min(3).max(50).regex(/^[a-zA-Z0-9_]+$/),
  displayName: z.string().min(1).max(100).optional(),
  phoneNumber: z.string().min(7).max(20).optional(),
  supabaseId: z.string().optional(),
});

export const SubmitKycSchema = z.object({
  govIdType: z.enum(["aadhaar", "passport", "pan", "voter_id", "driving_license"]),
  govIdNumber: z.string().min(5).max(100),
  fullName: z.string().min(2).max(200),
  dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  address: z.string().min(10),
  city: z.string().min(2),
  country: z.string().min(2).default("India"),
});

export const CreateListingSchema = z.object({
  gameId: z.string().uuid(),
  title: z.string().min(10).max(200),
  description: z.string().min(20),
  price: z.number().positive().max(999999),
  gameVariationData: z.record(z.string(), z.unknown()),
  screenshotUrls: z.array(z.url()).max(10).default([]),
  recoveryEmailChanged: z.boolean(),
  twoFactorDisabled: z.boolean(),
});

export const CreateMessageSchema = z.object({
  transactionId: z.string().uuid().optional(),
  receiverId: z.string().uuid(),
  content: z.string().min(1).max(5000),
});

// ─── TypeScript types ─────────────────────────────────────────────────────────

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type KycRecord = typeof kycRecords.$inferSelect;
export type Game = typeof games.$inferSelect;
export type GameVariation = typeof gameVariations.$inferSelect;
export type AccountListing = typeof accountListings.$inferSelect;
export type EscrowTransaction = typeof escrowTransactions.$inferSelect;
export type LegalNotice = typeof legalNotices.$inferSelect;
export type Dispute = typeof disputes.$inferSelect;
export type Message = typeof messages.$inferSelect;
export type AuditLog = typeof auditLogs.$inferSelect;
