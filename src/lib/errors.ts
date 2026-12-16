import { NextResponse } from "next/server";

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Codes raised by the SQL functions in supabase/migrations, mapped to user-facing text. */
const DB_ERRORS: Record<string, [number, string]> = {
  SESSION_NOT_FOUND: [500, "The party session is missing. Ask the admin to check the setup."],
  REGISTRATION_CLOSED: [409, "Registration is closed. Ask the admin to add you."],
  DEVICE_ALREADY_REGISTERED: [409, "This phone is already registered as someone else."],
  ATTENDEE_NOT_AVAILABLE: [409, "That name has already been claimed by another phone."],
  INVALID_SCORE: [400, "Pick a score from 1 to 10."],
  NOT_REGISTERED: [403, "This phone isn't registered. Join the tasting first."],
  AQUAVIT_NOT_FOUND: [404, "That aquavit no longer exists."],
  ROUND_NOT_OPEN: [409, "This round is closed – no more votes, sorry!"],
  TASTING_NOT_IN_PROGRESS: [409, "The tasting hasn't been started (or is already finished)."],
  ROUND_ALREADY_OPEN: [409, "Another round is already open. Close it first."],
  NO_ROUNDS_LEFT: [409, "All aquavits have been tasted."],
  ROUND_NOT_AVAILABLE: [409, "That round can't be opened in its current state."],
};

/** Unique constraints → messages. */
const CONSTRAINTS: Record<string, [number, string]> = {
  attendees_name_unique: [409, "Someone already has that name. Add an initial or a nickname!"],
  attendees_device_unique: [409, "This phone is already registered."],
  aquavits_one_open_round: [409, "Another round is already open. Close it first."],
  secret_santa_one_pending: [409, "A spin is already waiting for confirmation."],
  ratings_one_per_attendee: [409, "You've already rated this one – try again to update it."],
};

interface PgLikeError {
  code?: string;
  message?: string;
  details?: string | null;
}

/** Convert a Supabase/PostgREST error into an HttpError with a friendly message. */
export function dbError(err: PgLikeError, fallback = "Database error – please try again."): HttpError {
  const msg = err.message ?? "";
  for (const [code, [status, text]] of Object.entries(DB_ERRORS)) {
    if (msg === code || msg.startsWith(`${code}`)) return new HttpError(status, text);
  }
  if (err.code === "23505") {
    for (const [name, [status, text]] of Object.entries(CONSTRAINTS)) {
      if (msg.includes(name) || err.details?.includes(name)) return new HttpError(status, text);
    }
    return new HttpError(409, "That already exists.");
  }
  if (err.code === "23514" || err.code === "22001") return new HttpError(400, "Some of the input is invalid or too long.");
  console.error("[db]", err);
  return new HttpError(500, fallback);
}

/** Throw a friendly HttpError if a Supabase call failed. */
export function check<T>(res: { data: T; error: PgLikeError | null }, fallback?: string): T {
  if (res.error) throw dbError(res.error, fallback);
  return res.data;
}

export function json(data: unknown, init?: ResponseInit) {
  return NextResponse.json(data, {
    ...init,
    headers: { "Cache-Control": "no-store", ...(init?.headers ?? {}) },
  });
}

/** Wrap a route handler so thrown errors become JSON `{ error }` responses. */
export function route<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    try {
      return await fn(...args);
    } catch (e) {
      if (e instanceof HttpError) return json({ error: e.message }, { status: e.status });
      console.error("[api]", e);
      return json({ error: "Something went wrong on the server. Please try again." }, { status: 500 });
    }
  };
}

export async function readJson<T = Record<string, unknown>>(req: Request): Promise<T> {
  try {
    const body = await req.json();
    if (!body || typeof body !== "object") throw new Error();
    return body as T;
  } catch {
    throw new HttpError(400, "Invalid request body.");
  }
}
