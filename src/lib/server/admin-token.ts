// Stateless signed admin session token: "<expiresAtMs>.<hmac>".
// The HMAC key mixes in the PIN, so changing ADMIN_PIN logs everyone out.

import { createHmac, timingSafeEqual } from "node:crypto";

export const ADMIN_COOKIE = "xmas26_admin";
export const ADMIN_SESSION_HOURS = 14;

function sign(payload: string, secret: string, pin: string): string {
  return createHmac("sha256", `${secret}|${pin}`).update(`admin:${payload}`).digest("base64url");
}

export function createAdminToken(secret: string, pin: string, now = Date.now()): string {
  const exp = String(now + ADMIN_SESSION_HOURS * 3600_000);
  return `${exp}.${sign(exp, secret, pin)}`;
}

export function verifyAdminToken(token: string | undefined | null, secret: string, pin: string, now = Date.now()): boolean {
  if (!token) return false;
  const [exp, sig] = token.split(".");
  if (!exp || !sig || !/^\d+$/.test(exp)) return false;
  if (Number(exp) < now) return false;
  const expected = Buffer.from(sign(exp, secret, pin));
  const given = Buffer.from(sig);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

/** Constant-time PIN comparison. */
export function pinMatches(given: string, expected: string): boolean {
  const a = Buffer.from(given.padEnd(8, "\0"));
  const b = Buffer.from(expected.padEnd(8, "\0"));
  return a.length === b.length && timingSafeEqual(a, b) && given.length === expected.length;
}

/** Brute-force throttling rules for PIN attempts. */
export const PIN_LIMITS = {
  windowMinutes: 10,
  maxFailuresPerIp: 5,
  maxFailuresGlobal: 25,
} as const;
