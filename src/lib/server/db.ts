import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { check, HttpError } from "@/lib/errors";
import { serverEnv } from "./env";

let client: SupabaseClient | null = null;

/** Service-role Supabase client. Server only – bypasses RLS. */
export function db(): SupabaseClient {
  if (client) return client;
  const env = serverEnv();
  client = createClient(env.supabaseUrl, env.serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) },
  });
  return client;
}

export interface SessionRow {
  id: string;
  slug: string;
  name: string;
  event_date: string | null;
  registration_open: boolean;
  tasting_status: "setup" | "in_progress" | "finished";
  sound_enabled: boolean;
  version: number;
}

/** The active party session (created on first use if the seed row is missing). */
export async function getSession(): Promise<SessionRow> {
  const slug = serverEnv().sessionSlug;
  const found = check(await db().from("party_sessions").select("*").eq("slug", slug).maybeSingle<SessionRow>());
  if (found) return found;
  const created = await db()
    .from("party_sessions")
    .upsert({ slug }, { onConflict: "slug", ignoreDuplicates: true })
    .select("*")
    .maybeSingle<SessionRow>();
  if (created.data) return created.data;
  const again = check(await db().from("party_sessions").select("*").eq("slug", slug).maybeSingle<SessionRow>());
  if (!again) throw new HttpError(500, "Could not create the party session. Have the migrations been applied?");
  return again;
}
