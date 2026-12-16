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
  SESSION_NOT_FOUND: [500, "Festen finnes ikke i databasen. Be admin sjekke oppsettet."],
  REGISTRATION_CLOSED: [409, "Påmeldingen er stengt. Be admin om å legge deg til."],
  DEVICE_ALREADY_REGISTERED: [409, "Denne mobilen er allerede registrert på noen andre."],
  ATTENDEE_NOT_AVAILABLE: [409, "Det navnet er allerede tatt av en annen mobil."],
  INVALID_SCORE: [400, "Velg en karakter fra 1 til 10."],
  NOT_REGISTERED: [403, "Denne mobilen er ikke påmeldt. Bli med på smakingen først."],
  AQUAVIT_NOT_FOUND: [404, "Den akevitten finnes ikke lenger."],
  ROUND_NOT_OPEN: [409, "Runden er stengt, så det går ikke an å stemme mer. Beklager!"],
  TASTING_NOT_IN_PROGRESS: [409, "Smakingen har ikke startet (eller er allerede ferdig)."],
  ROUND_ALREADY_OPEN: [409, "En annen runde er allerede åpen. Steng den først."],
  NO_ROUNDS_LEFT: [409, "Alle akevittene er smakt."],
  ROUND_NOT_AVAILABLE: [409, "Den runden kan ikke åpnes akkurat nå."],
};

/** Unique constraints → messages. */
const CONSTRAINTS: Record<string, [number, string]> = {
  attendees_name_unique: [409, "Noen har allerede det navnet. Legg til en forbokstav eller et kallenavn!"],
  attendees_device_unique: [409, "Denne mobilen er allerede påmeldt."],
  aquavits_one_open_round: [409, "En annen runde er allerede åpen. Steng den først."],
  secret_santa_one_pending: [409, "Et spinn venter allerede på å bli bekreftet."],
  ratings_one_per_attendee: [409, "Du har allerede gitt karakter til denne. Prøv igjen for å oppdatere den."],
};

interface PgLikeError {
  code?: string;
  message?: string;
  details?: string | null;
}

/** Convert a Supabase/PostgREST error into an HttpError with a friendly message. */
export function dbError(err: PgLikeError, fallback = "Noe gikk galt med databasen. Prøv igjen."): HttpError {
  const msg = err.message ?? "";
  for (const [code, [status, text]] of Object.entries(DB_ERRORS)) {
    if (msg === code || msg.startsWith(`${code}`)) return new HttpError(status, text);
  }
  if (err.code === "23505") {
    for (const [name, [status, text]] of Object.entries(CONSTRAINTS)) {
      if (msg.includes(name) || err.details?.includes(name)) return new HttpError(status, text);
    }
    return new HttpError(409, "Det finnes allerede.");
  }
  if (err.code === "23514" || err.code === "22001") return new HttpError(400, "Noe av det du skrev er ugyldig eller for langt.");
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
      return json({ error: "Noe gikk galt på serveren. Prøv igjen." }, { status: 500 });
    }
  };
}

export async function readJson<T = Record<string, unknown>>(req: Request): Promise<T> {
  try {
    const body = await req.json();
    if (!body || typeof body !== "object") throw new Error();
    return body as T;
  } catch {
    throw new HttpError(400, "Ugyldig forespørsel.");
  }
}
