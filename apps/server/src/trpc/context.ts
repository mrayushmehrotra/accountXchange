import type { HonoRequest } from "hono";
import { db } from "../db/init";
import { users } from "../db/schema";
import { eq } from "drizzle-orm";

export type Context = {
  req: HonoRequest;
  userId: string | null;
  userRole: "buyer" | "seller" | "admin" | null;
  ipAddress: string;
};

/**
 * Creates a tRPC context from an incoming Hono request.
 * Reads `x-user-id` (Supabase user UUID) from the request headers.
 * This ID is validated from Supabase JWT on the Hono middleware layer (see index.ts).
 */
export async function createContext(req: HonoRequest): Promise<Context> {
  const supabaseId = req.header("x-user-id") ?? null;
  const ipAddress =
    req.header("x-forwarded-for")?.split(",")[0]?.trim() ??
    req.header("cf-connecting-ip") ??
    "unknown";

  let userId: string | null = null;
  let userRole: Context["userRole"] = null;

  if (supabaseId) {
    const [user] = await db
      .select({ id: users.id, role: users.role, isBanned: users.isBanned })
      .from(users)
      .where(eq(users.supabaseId, supabaseId))
      .limit(1);

    if (user && !user.isBanned) {
      userId = user.id;
      userRole = user.role;
    }
  }

  return { req, userId, userRole, ipAddress };
}
