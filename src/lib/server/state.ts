import "server-only";
import { findCatalogEntry, findDrink } from "@/lib/aquavit-catalog";
import { check } from "@/lib/errors";
import { buildResults } from "@/lib/stats";
import type { AquavitDTO, DrawDTO, PartyState, WheelCandidate } from "@/lib/types";
import { db, getSession, type SessionRow } from "./db";

export interface AttendeeRow {
  id: string;
  name: string;
  secret_santa: boolean;
  device_id: string | null;
  created_at: string;
}
export interface AquavitRow {
  id: string;
  name: string;
  description: string | null;
  image_url: string | null;
  display_order: number;
  round_status: "not_started" | "open" | "closed";
  opened_at: string | null;
  closed_at: string | null;
  created_at: string;
}
export interface RatingRow {
  aquavit_id: string;
  attendee_id: string;
  score: number;
  comment: string | null;
  updated_at: string;
}
export interface DrawRow {
  id: string;
  status: "pending" | "confirmed" | "discarded";
  winner_attendee_id: string | null;
  winner_name: string;
  candidates: WheelCandidate[];
  winner_index: number;
  landing_offset: number;
  extra_turns: number;
  spin_duration_ms: number;
  spin_started_at: string;
  decided_at: string | null;
  created_at: string;
}

export interface PartyData {
  session: SessionRow;
  attendees: AttendeeRow[];
  aquavits: AquavitRow[];
  ratings: RatingRow[];
  draws: DrawRow[];
}

/** Everything about the party, straight from the database. */
export async function loadPartyData(): Promise<PartyData> {
  const session = await getSession();
  const sb = db();
  const [attendees, aquavits, ratings, draws] = await Promise.all([
    sb.from("attendees").select("id, name, secret_santa, device_id, created_at").eq("session_id", session.id).order("name"),
    sb
      .from("aquavits")
      .select("id, name, description, image_url, display_order, round_status, opened_at, closed_at, created_at")
      .eq("session_id", session.id)
      .order("display_order")
      .order("created_at"),
    sb.from("ratings").select("aquavit_id, attendee_id, score, comment, updated_at").eq("session_id", session.id),
    sb.from("secret_santa_draws").select("*").eq("session_id", session.id).order("created_at", { ascending: false }).limit(100),
  ]);
  return {
    session,
    attendees: (check(attendees) ?? []) as AttendeeRow[],
    aquavits: (check(aquavits) ?? []) as AquavitRow[],
    ratings: (check(ratings) ?? []) as RatingRow[],
    draws: (check(draws) ?? []) as DrawRow[],
  };
}

export function toDrawDTO(d: DrawRow): DrawDTO {
  return {
    id: d.id,
    status: d.status,
    winnerAttendeeId: d.winner_attendee_id,
    winnerName: d.winner_name,
    candidates: Array.isArray(d.candidates) ? d.candidates : [],
    winnerIndex: d.winner_index,
    landingOffset: d.landing_offset,
    extraTurns: d.extra_turns,
    spinDurationMs: d.spin_duration_ms,
    spinStartedAt: new Date(d.spin_started_at).getTime(),
    decidedAt: d.decided_at,
  };
}

export function resultsFrom(data: PartyData) {
  return buildResults(
    data.attendees.map((a) => ({ id: a.id, name: a.name })),
    data.aquavits.map((a) => ({ id: a.id, name: a.name })),
    data.ratings.map((r) => ({ attendeeId: r.attendee_id, aquavitId: r.aquavit_id, score: r.score, comment: r.comment })),
  );
}

/**
 * Public view of the party. Individual scores are never included while a round
 * is open; comments (with names and scores) only once a round is closed.
 */
export function toPartyState(data: PartyData, isAdmin: boolean): PartyState {
  const { session, attendees, aquavits, ratings, draws } = data;
  const nameOf = new Map(attendees.map((a) => [a.id, a.name]));

  const aquavitDTOs: AquavitDTO[] = aquavits.map((a, i) => {
    const mine = ratings.filter((r) => r.aquavit_id === a.id && nameOf.has(r.attendee_id));
    const closed = a.round_status === "closed";
    const distribution = closed ? Array.from({ length: 10 }, (_, s) => mine.filter((r) => r.score === s + 1).length) : null;
    const facts = findCatalogEntry(a.name);
    return {
      id: a.id,
      name: a.name,
      description: a.description,
      imageUrl: a.image_url ?? facts?.image ?? null,
      facts,
      drink: findDrink(a.name),
      displayOrder: a.display_order,
      position: i + 1,
      roundStatus: a.round_status,
      openedAt: a.opened_at,
      closedAt: a.closed_at,
      ratingCount: mine.length,
      average: mine.length ? mine.reduce((s, r) => s + r.score, 0) / mine.length : null,
      distribution,
      comments: closed
        ? mine
            .filter((r) => r.comment && r.comment.trim())
            .sort((x, y) => x.updated_at.localeCompare(y.updated_at))
            .map((r) => ({ attendeeName: nameOf.get(r.attendee_id)!, score: r.score, comment: r.comment!.trim() }))
        : [],
    };
  });

  const open = aquavits.find((a) => a.round_status === "open");
  const pending = draws.find((d) => d.status === "pending");
  const showResults = session.tasting_status === "finished" || isAdmin;

  return {
    serverTime: Date.now(),
    isAdmin,
    session: {
      id: session.id,
      name: session.name,
      eventDate: session.event_date,
      registrationOpen: session.registration_open,
      tastingStatus: session.tasting_status,
      soundEnabled: session.sound_enabled,
      version: Number(session.version),
    },
    attendees: attendees.map((a) => ({ id: a.id, name: a.name, secretSanta: a.secret_santa, claimed: !!a.device_id })),
    aquavits: aquavitDTOs,
    openRound: open
      ? {
          aquavitId: open.id,
          votedAttendeeIds: ratings.filter((r) => r.aquavit_id === open.id).map((r) => r.attendee_id),
        }
      : null,
    secretSanta: {
      eligible: attendees.filter((a) => a.secret_santa).map((a) => ({ id: a.id, name: a.name })),
      pending: pending ? toDrawDTO(pending) : null,
      history: draws.filter((d) => d.status !== "pending").map(toDrawDTO),
    },
    results: showResults ? resultsFrom(data) : null,
  };
}

export async function loadPartyState(isAdmin: boolean): Promise<PartyState> {
  return toPartyState(await loadPartyData(), isAdmin);
}
