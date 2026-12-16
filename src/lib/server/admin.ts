import "server-only";
import { cookies } from "next/headers";
import { HttpError } from "@/lib/errors";
import { serverEnv } from "./env";
import { ADMIN_COOKIE, verifyAdminToken } from "./admin-token";

export async function isAdmin(): Promise<boolean> {
  const env = serverEnv();
  const store = await cookies();
  return verifyAdminToken(store.get(ADMIN_COOKIE)?.value, env.adminSecret, env.adminPin);
}

/** Throws 401 unless the request carries a valid admin cookie. */
export async function requireAdmin(req: Request): Promise<void> {
  // Admin mutations must be JSON or multipart (blocks simple cross-site form posts).
  if (req.method !== "GET") {
    const type = req.headers.get("content-type") ?? "";
    if (!type.includes("application/json") && !type.includes("multipart/form-data")) {
      throw new HttpError(415, "Forespørselen støttes ikke.");
    }
  }
  if (!(await isAdmin())) throw new HttpError(401, "Du må logge inn som admin (eller innloggingen har gått ut).");
}

export function clientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim().slice(0, 64);
  return (req.headers.get("x-real-ip") ?? "unknown").slice(0, 64);
}
