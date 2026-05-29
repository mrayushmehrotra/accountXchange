import { createClient } from "@supabase/supabase-js";

if (!process.env.SUPABASE_URL) {
  throw new Error("SUPABASE_URL is not set in environment variables");
}
if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
  throw new Error(
    "SUPABASE_SERVICE_ROLE_KEY is not set in environment variables"
  );
}

// Service role client — only used server-side, NEVER exposed to client
export const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  {
    auth: { autoRefreshToken: false, persistSession: false },
  }
);

// ─── Storage buckets ──────────────────────────────────────────────────────────
export const BUCKETS = {
  AVATARS: "avatars",           // User profile pictures
  KYC_DOCS: "kyc-documents",   // Government ID scans (private bucket)
  ACCOUNT_SCREENSHOTS: "account-screenshots", // Game account proof images
  LEGAL_NOTICES: "legal-notices", // Generated PDF notices (private bucket)
  DISPUTE_EVIDENCE: "dispute-evidence", // Evidence uploads (private bucket)
  GAME_ICONS: "game-icons",    // Game icons and banners (public bucket)
} as const;

/**
 * Generates a public URL for a file in a public bucket.
 */
export function getPublicUrl(bucket: string, path: string): string {
  const { data } = supabase.storage.from(bucket).getPublicUrl(path);
  return data.publicUrl;
}

/**
 * Creates a time-limited signed URL for a private bucket (e.g. KYC documents, legal notices).
 * Default expiry: 1 hour.
 */
export async function getSignedUrl(
  bucket: string,
  path: string,
  expiresIn = 3600
): Promise<string> {
  const { data, error } = await supabase.storage
    .from(bucket)
    .createSignedUrl(path, expiresIn);
  if (error || !data) {
    throw new Error(`Failed to create signed URL: ${error?.message}`);
  }
  return data.signedUrl;
}

/**
 * Uploads a file (Buffer/Blob) to a Supabase Storage bucket.
 * Returns the storage path of the uploaded file.
 */
export async function uploadFile(
  bucket: string,
  path: string,
  file: Buffer | Blob,
  contentType: string
): Promise<string> {
  const { error } = await supabase.storage.from(bucket).upload(path, file, {
    contentType,
    upsert: false,
  });
  if (error) {
    throw new Error(`Failed to upload file to ${bucket}/${path}: ${error.message}`);
  }
  return path;
}

/**
 * Verifies a Supabase JWT token and returns the user's ID.
 * Used by Hono middleware to authenticate requests.
 */
export async function verifySupabaseToken(
  token: string
): Promise<{ id: string; email: string } | null> {
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data.user) return null;
  return { id: data.user.id, email: data.user.email ?? "" };
}
