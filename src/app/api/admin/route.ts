import { randomInt } from "node:crypto";
import { HttpError, check, json, readJson, route } from "@/lib/errors";
import { MAX_AQUAVIT_NAME, MAX_DESCRIPTION } from "@/lib/limits";
import { normalizeName, validateName } from "@/lib/names";
import { requireAdmin } from "@/lib/server/admin";
import { db, getSession, type SessionRow } from "@/lib/server/db";
import { isUuid, optionalText, requiredText } from "@/lib/validate";
import { chooseSpin } from "@/lib/wheel";

type Body = Record<string, unknown> & { action?: unknown };
type Handler = (body: Body, session: SessionRow) => Promise<unknown>;

const RESET_WORD = "RESET";

function id(v: unknown, label = "id"): string {
  if (!isUuid(v)) throw new HttpError(400, `Invalid ${label}.`);
  return v;
}

function bool(v: unknown, label: string): boolean {
  if (typeof v !== "boolean") throw new HttpError(400, `Invalid ${label}.`);
  return v;
}

function attendeeName(v: unknown): string {
  const name = normalizeName(String(v ?? ""));
  const err = validateName(name);
  if (err) throw new HttpError(400, err);
  return name;
}

function imageUrl(v: unknown): string | null {
  const url = optionalText(v, 1000, "Image URL");
  if (url && !/^https?:\/\//i.test(url)) throw new HttpError(400, "Image URL must start with http:// or https://");
  return url;
}

function requireResetWord(body: Body) {
  if (body.confirm !== RESET_WORD) throw new HttpError(400, `Type ${RESET_WORD} to confirm.`);
}

/** Run an update and fail with `message` if no row matched the conditions. */
async function expectRow(res: PromiseLike<{ data: unknown; error: { code?: string; message?: string } | null }>, message: string) {
  const data = check(await res) as unknown[] | null;
  if (!data || data.length === 0) throw new HttpError(409, message);
  return data;
}

const handlers: Record<string, Handler> = {
  // ─── Attendees ─────────────────────────────────────────────────────────────
  "attendee.add": async (b, s) => {
    check(
      await db()
        .from("attendees")
        .insert({ session_id: s.id, name: attendeeName(b.name), secret_santa: b.secretSanta === true })
        .select("id"),
    );
  },
  "attendee.rename": async (b, s) => {
    await expectRow(
      db().from("attendees").update({ name: attendeeName(b.name) }).eq("id", id(b.id)).eq("session_id", s.id).select("id"),
      "That attendee no longer exists.",
    );
  },
  "attendee.remove": async (b, s) => {
    check(await db().from("attendees").delete().eq("id", id(b.id)).eq("session_id", s.id));
  },
  "attendee.setSecretSanta": async (b, s) => {
    await expectRow(
      db().from("attendees").update({ secret_santa: bool(b.value, "value") }).eq("id", id(b.id)).eq("session_id", s.id).select("id"),
      "That attendee no longer exists.",
    );
  },
  "attendee.setAllSecretSanta": async (b, s) => {
    check(await db().from("attendees").update({ secret_santa: bool(b.value, "value") }).eq("session_id", s.id));
  },
  "attendee.unlink": async (b, s) => {
    check(await db().from("attendees").update({ device_id: null }).eq("id", id(b.id)).eq("session_id", s.id));
  },
  "registration.set": async (b, s) => {
    const open = bool(b.open, "open");
    if (open && s.tasting_status !== "setup") {
      throw new HttpError(409, "Registration can't reopen once the tasting has started. Add late arrivals manually instead.");
    }
    check(await db().from("party_sessions").update({ registration_open: open }).eq("id", s.id));
  },

  // ─── Aquavits ──────────────────────────────────────────────────────────────
  "aquavit.add": async (b, s) => {
    if (s.tasting_status === "finished") throw new HttpError(409, "The tasting is finished.");
    const last = check(
      await db().from("aquavits").select("display_order").eq("session_id", s.id).order("display_order", { ascending: false }).limit(1),
    ) as { display_order: number }[] | null;
    check(
      await db()
        .from("aquavits")
        .insert({
          session_id: s.id,
          name: requiredText(b.name, MAX_AQUAVIT_NAME, "Name"),
          description: optionalText(b.description, MAX_DESCRIPTION, "Description"),
          image_url: imageUrl(b.imageUrl),
          display_order: (last?.[0]?.display_order ?? 0) + 1,
        })
        .select("id"),
    );
  },
  "aquavit.update": async (b, s) => {
    await expectRow(
      db()
        .from("aquavits")
        .update({
          name: requiredText(b.name, MAX_AQUAVIT_NAME, "Name"),
          description: optionalText(b.description, MAX_DESCRIPTION, "Description"),
          image_url: imageUrl(b.imageUrl),
        })
        .eq("id", id(b.id))
        .eq("session_id", s.id)
        .select("id"),
      "That aquavit no longer exists.",
    );
  },
  "aquavit.remove": async (b, s) => {
    await expectRow(
      db().from("aquavits").delete().eq("id", id(b.id)).eq("session_id", s.id).eq("round_status", "not_started").select("id"),
      "Only aquavits that haven't been tasted yet can be removed.",
    );
  },
  "aquavit.reorder": async (b, s) => {
    if (!Array.isArray(b.ids) || b.ids.length > 100) throw new HttpError(400, "Invalid order.");
    const ids = b.ids.map((x) => id(x));
    for (let i = 0; i < ids.length; i++) {
      check(await db().from("aquavits").update({ display_order: i + 1 }).eq("id", ids[i]).eq("session_id", s.id));
    }
  },

  // ─── Tasting ───────────────────────────────────────────────────────────────
  "tasting.start": async (_b, s) => {
    if (s.registration_open) throw new HttpError(409, "Lock registration before starting the tasting.");
    const aquavits = check(await db().from("aquavits").select("id").eq("session_id", s.id).limit(1)) as unknown[] | null;
    if (!aquavits?.length) throw new HttpError(409, "Add at least one aquavit first.");
    await expectRow(
      db()
        .from("party_sessions")
        .update({ tasting_status: "in_progress" })
        .eq("id", s.id)
        .eq("tasting_status", "setup")
        .eq("registration_open", false)
        .select("id"),
      "The tasting has already started.",
    );
  },
  "tasting.open": async (b, s) => {
    const aquavitId = b.aquavitId == null ? null : id(b.aquavitId, "aquavit");
    check(await db().rpc("open_round", { p_session_id: s.id, p_aquavit_id: aquavitId }));
  },
  "tasting.close": async (b, s) => {
    await expectRow(
      db()
        .from("aquavits")
        .update({ round_status: "closed", closed_at: new Date().toISOString() })
        .eq("id", id(b.aquavitId, "aquavit"))
        .eq("session_id", s.id)
        .eq("round_status", "open")
        .select("id"),
      "That round isn't open (maybe it was already closed).",
    );
  },
  "tasting.reopen": async (b, s) => {
    check(await db().rpc("reopen_round", { p_session_id: s.id, p_aquavit_id: id(b.aquavitId, "aquavit") }));
  },
  "tasting.finish": async (_b, s) => {
    const rows = (check(await db().from("aquavits").select("round_status").eq("session_id", s.id)) ?? []) as { round_status: string }[];
    if (rows.some((r) => r.round_status === "open")) throw new HttpError(409, "Close the current round first.");
    if (rows.some((r) => r.round_status === "not_started")) {
      throw new HttpError(409, "Some aquavits haven't been tasted yet. Taste them or remove them first.");
    }
    await expectRow(
      db().from("party_sessions").update({ tasting_status: "finished" }).eq("id", s.id).eq("tasting_status", "in_progress").select("id"),
      "The tasting isn't in progress.",
    );
  },
  "tasting.unfinish": async (_b, s) => {
    await expectRow(
      db().from("party_sessions").update({ tasting_status: "in_progress" }).eq("id", s.id).eq("tasting_status", "finished").select("id"),
      "The tasting isn't finished.",
    );
  },

  // ─── Secret Santa ──────────────────────────────────────────────────────────
  "santa.spin": async (_b, s) => {
    const eligible = (check(
      await db().from("attendees").select("id, name").eq("session_id", s.id).eq("secret_santa", true).order("name"),
    ) ?? []) as { id: string; name: string }[];
    if (eligible.length === 0) throw new HttpError(409, "Nobody is eligible for Secret Santa yet. Tick some names in the admin page.");

    // Shuffle the wheel order (Fisher–Yates) so neighbours vary between spins.
    const candidates = [...eligible];
    for (let i = candidates.length - 1; i > 0; i--) {
      const j = randomInt(i + 1);
      [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
    }
    const spin = chooseSpin(candidates.length, (n) => randomInt(n));
    const winner = candidates[spin.winnerIndex];
    const draw = check(
      await db()
        .from("secret_santa_draws")
        .insert({
          session_id: s.id,
          status: "pending",
          winner_attendee_id: winner.id,
          winner_name: winner.name,
          candidates,
          winner_index: spin.winnerIndex,
          landing_offset: spin.landingOffset,
          extra_turns: spin.extraTurns,
          spin_duration_ms: spin.durationMs,
        })
        .select("id")
        .single(),
    ) as { id: string };
    return { drawId: draw.id };
  },
  "santa.confirm": async (b, s) => {
    const drawId = id(b.drawId, "draw");
    const row = check(
      await db().from("secret_santa_draws").select("status, spin_started_at, spin_duration_ms").eq("id", drawId).eq("session_id", s.id).maybeSingle(),
    ) as { status: string; spin_started_at: string; spin_duration_ms: number } | null;
    if (!row) throw new HttpError(404, "That spin no longer exists.");
    if (row.status === "confirmed") return; // double click – already done
    if (row.status !== "pending") throw new HttpError(409, "That spin was discarded.");
    if (Date.now() < new Date(row.spin_started_at).getTime() + row.spin_duration_ms - 250) {
      throw new HttpError(409, "Let the wheel stop first!");
    }
    check(
      await db()
        .from("secret_santa_draws")
        .update({ status: "confirmed", decided_at: new Date().toISOString() })
        .eq("id", drawId)
        .eq("status", "pending"),
    );
  },
  "santa.discard": async (b, s) => {
    check(
      await db()
        .from("secret_santa_draws")
        .update({ status: "discarded", decided_at: new Date().toISOString() })
        .eq("id", id(b.drawId, "draw"))
        .eq("session_id", s.id)
        .eq("status", "pending"),
    );
  },

  // ─── Settings & resets ─────────────────────────────────────────────────────
  "settings.update": async (b, s) => {
    const patch: Record<string, unknown> = {};
    if (b.name !== undefined) patch.name = requiredText(b.name, 80, "Event name");
    if (b.eventDate !== undefined) {
      const d = optionalText(b.eventDate, 10, "Date");
      if (d && !/^\d{4}-\d{2}-\d{2}$/.test(d)) throw new HttpError(400, "Date must be YYYY-MM-DD.");
      patch.event_date = d;
    }
    if (b.soundEnabled !== undefined) patch.sound_enabled = bool(b.soundEnabled, "soundEnabled");
    if (Object.keys(patch).length === 0) return;
    check(await db().from("party_sessions").update(patch).eq("id", s.id));
  },
  "reset.tasting": async (b, s) => {
    requireResetWord(b);
    check(await db().rpc("reset_tasting", { p_session_id: s.id }));
  },
  "reset.secretSanta": async (b, s) => {
    requireResetWord(b);
    check(await db().rpc("reset_secret_santa", { p_session_id: s.id }));
  },
  "reset.all": async (b, s) => {
    requireResetWord(b);
    check(await db().rpc("reset_session", { p_session_id: s.id }));
  },
};

/** Single endpoint for every admin mutation: `{ action: "tasting.open", ...params }`. */
export const POST = route(async (req: Request) => {
  await requireAdmin(req);
  const body = await readJson<Body>(req);
  const action = typeof body.action === "string" ? body.action : "";
  const handler = Object.hasOwn(handlers, action) ? handlers[action] : undefined;
  if (!handler) throw new HttpError(400, "Unknown admin action.");
  const session = await getSession();
  const result = await handler(body, session);
  return json({ ok: true, ...(result && typeof result === "object" ? result : {}) });
});
