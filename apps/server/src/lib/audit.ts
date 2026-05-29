import { auditLogs } from "../db/schema";
import { db } from "../db/init";

export type AuditAction =
  | "user.created"
  | "user.banned"
  | "kyc.submitted"
  | "kyc.approved"
  | "kyc.rejected"
  | "listing.created"
  | "listing.sold"
  | "listing.removed"
  | "escrow.created"
  | "escrow.funded"
  | "escrow.credentials_submitted"
  | "escrow.buyer_confirmed"
  | "escrow.warranty_started"
  | "escrow.released"
  | "escrow.refunded"
  | "legal.generated"
  | "legal.buyer_signed"
  | "legal.seller_signed"
  | "dispute.opened"
  | "dispute.resolved"
  | "admin.action";

type LogEventArgs = {
  userId?: string | null;
  action: AuditAction;
  resourceType?: string;
  resourceId?: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
};

/**
 * Writes an immutable audit log entry to the database.
 * Call this on every critical action in the system.
 * Swallows its own errors so it never crashes a transaction.
 */
export async function logEvent({
  userId,
  action,
  resourceType,
  resourceId,
  metadata,
  ipAddress,
  userAgent,
}: LogEventArgs): Promise<void> {
  try {
    await db.insert(auditLogs).values({
      userId: userId ?? null,
      action,
      resourceType,
      resourceId,
      metadata,
      ipAddress,
      userAgent,
    });

    // Also log to stdout (structured JSON) for server-side log aggregation
    console.log(
      JSON.stringify({
        level: "info",
        event: action,
        userId,
        resourceType,
        resourceId,
        ip: ipAddress,
        ts: new Date().toISOString(),
        ...(metadata ?? {}),
      })
    );
  } catch (err) {
    console.error("[audit] Failed to write audit log:", err);
  }
}
