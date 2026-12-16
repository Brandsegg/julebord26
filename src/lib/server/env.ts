import "server-only";
import { HttpError } from "@/lib/errors";

export interface ServerEnv {
  supabaseUrl: string;
  serviceKey: string;
  adminPin: string;
  adminSecret: string;
  sessionSlug: string;
}

let cached: ServerEnv | null = null;

/** Validated server-side configuration. Throws a readable 500 if something is missing. */
export function serverEnv(): ServerEnv {
  if (cached) return cached;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL ?? "";
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SECRET_KEY ?? "";
  const adminPin = (process.env.ADMIN_PIN ?? "").trim();
  const adminSecret = process.env.ADMIN_SESSION_SECRET ?? "";
  const sessionSlug = (process.env.PARTY_SESSION_SLUG ?? "").trim() || "christmas-2026";

  const missing: string[] = [];
  if (!supabaseUrl) missing.push("NEXT_PUBLIC_SUPABASE_URL");
  if (!serviceKey) missing.push("SUPABASE_SERVICE_ROLE_KEY");
  if (!/^\d{4}$/.test(adminPin)) missing.push("ADMIN_PIN (exactly 4 digits)");
  if (adminSecret.length < 16) missing.push("ADMIN_SESSION_SECRET (at least 16 characters)");
  if (missing.length) {
    throw new HttpError(500, `Server configuration missing: ${missing.join(", ")}. See README.md.`);
  }
  cached = { supabaseUrl, serviceKey, adminPin, adminSecret, sessionSlug };
  return cached;
}
