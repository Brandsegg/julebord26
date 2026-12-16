import { HttpError, json, readJson, route } from "@/lib/errors";
import { clientIp, isAdmin } from "@/lib/server/admin";
import { ADMIN_COOKIE, ADMIN_SESSION_HOURS, PIN_LIMITS, createAdminToken, pinMatches } from "@/lib/server/admin-token";
import { db } from "@/lib/server/db";
import { serverEnv } from "@/lib/server/env";

async function countFailures(sinceIso: string, ip?: string): Promise<number> {
  let q = db()
    .from("admin_login_attempts")
    .select("id", { count: "exact", head: true })
    .eq("success", false)
    .gte("attempted_at", sinceIso);
  if (ip) q = q.eq("ip", ip);
  const { count, error } = await q;
  if (error) throw new HttpError(500, "Klarte ikke å sjekke innloggingsforsøk. Får serveren kontakt med databasen?");
  return count ?? 0;
}

/** Is the current browser logged in as admin? */
export const GET = route(async () => json({ isAdmin: await isAdmin() }));

/** Log in with the 4-digit PIN. Throttled per IP and globally. */
export const POST = route(async (req: Request) => {
  const env = serverEnv();
  const { pin } = await readJson<{ pin?: unknown }>(req);
  const ip = clientIp(req);
  const since = new Date(Date.now() - PIN_LIMITS.windowMinutes * 60_000).toISOString();

  const [ipFailures, allFailures] = await Promise.all([countFailures(since, ip), countFailures(since)]);
  if (ipFailures >= PIN_LIMITS.maxFailuresPerIp || allFailures >= PIN_LIMITS.maxFailuresGlobal) {
    throw new HttpError(429, `For mange feil PIN-koder. Ta en slurk og prøv igjen om ${PIN_LIMITS.windowMinutes} minutter.`);
  }

  const given = typeof pin === "string" ? pin.trim() : "";
  if (!/^\d{4}$/.test(given)) throw new HttpError(400, "PIN-koden har fire siffer.");

  const ok = pinMatches(given, env.adminPin);
  await db().from("admin_login_attempts").insert({ ip, success: ok });
  // Housekeeping: forget attempts older than a day.
  await db()
    .from("admin_login_attempts")
    .delete()
    .lt("attempted_at", new Date(Date.now() - 86_400_000).toISOString());

  if (!ok) {
    const left = PIN_LIMITS.maxFailuresPerIp - ipFailures - 1;
    throw new HttpError(401, left > 0 ? `Feil PIN. ${left} forsøk igjen.` : "Feil PIN. Du er stengt ute en liten stund.");
  }

  const res = json({ ok: true });
  res.cookies.set(ADMIN_COOKIE, createAdminToken(env.adminSecret, env.adminPin), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: ADMIN_SESSION_HOURS * 3600,
  });
  return res;
});

/** Log out. */
export const DELETE = route(async () => {
  const res = json({ ok: true });
  res.cookies.set(ADMIN_COOKIE, "", { httpOnly: true, path: "/", maxAge: 0 });
  return res;
});
