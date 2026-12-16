// Leaderboard and end-of-tasting statistics. Pure functions – no I/O – so they
// can be unit tested and reused by the API (live state) and the PDF report.

import { dec } from "./format";
import type { Award, LeaderboardEntry, Results } from "./types";

export interface StatAquavit {
  id: string;
  name: string;
}
export interface StatAttendee {
  id: string;
  name: string;
}
export interface StatRating {
  attendeeId: string;
  aquavitId: string;
  score: number;
  comment: string | null;
}

/** Minimum data required before a statistic is shown at all. */
export const STAT_RULES = {
  /** Aquavits need this many ratings to be considered for best/worst. */
  minRatingsPerAquavit: 2,
  /** ...and this many to be called "controversial". */
  minRatingsForControversy: 3,
  /** Best/worst need at least this many qualifying aquavits to compare. */
  minAquavitsToCompare: 2,
  /** A rater needs this many comparable ratings for generous/harsh. */
  minRatingsPerRater: 2,
  /** Generous/harsh/fence-sitter need this many qualifying raters. */
  minRaters: 3,
  /** A pair of raters must share this many aquavits to be compared. */
  minSharedForPair: 2,
  /** Generous/harsh must deviate at least this much from the room (points). */
  minBias: 0.2,
  /** Fence-sitter needs this many own ratings. */
  minRatingsForFenceSitter: 3,
  minCommentsForChatterbox: 2,
} as const;

const EPS = 1e-9;

export function mean(xs: number[]): number {
  return xs.reduce((a, b) => a + b, 0) / xs.length;
}

/** Population standard deviation. */
export function stdDev(xs: number[]): number {
  const m = mean(xs);
  return Math.sqrt(mean(xs.map((x) => (x - m) ** 2)));
}

const same = (a: number, b: number) => Math.abs(a - b) < EPS;
const fmt = (n: number, d = 1) => dec(n, d);
const signed = (n: number, d = 1) => `${n >= 0 ? "+" : "−"}${dec(Math.abs(n), d)}`;
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const range = (min: number, max: number) => (min === max ? `${min}` : `fra ${min} til ${max}`);

function groupScores(ratings: StatRating[], key: "aquavitId" | "attendeeId"): Map<string, number[]> {
  const m = new Map<string, number[]>();
  for (const r of ratings) {
    const list = m.get(r[key]);
    if (list) list.push(r.score);
    else m.set(r[key], [r.score]);
  }
  return m;
}

/** Pick every item tied for the best value according to `better`. */
function pickBest<T>(items: T[], value: (t: T) => number, better: (a: number, b: number) => boolean): { best: number; winners: T[] } | null {
  if (items.length === 0) return null;
  let best = value(items[0]);
  for (const it of items) {
    const v = value(it);
    if (better(v, best) && !same(v, best)) best = v;
  }
  return { best, winners: items.filter((it) => same(value(it), best)) };
}

// ─── Leaderboard ────────────────────────────────────────────────────────────

/**
 * Sorted by average (highest first). Equal averages share a rank (competition
 * ranking: 1, 2, 2, 4) and are flagged `tied`; within a tie, more ratings come
 * first. Unrated aquavits are listed last without a rank.
 */
export function buildLeaderboard(aquavits: StatAquavit[], ratings: StatRating[]): LeaderboardEntry[] {
  const byAquavit = groupScores(ratings, "aquavitId");
  const order = new Map(aquavits.map((a, i) => [a.id, i]));

  const entries: LeaderboardEntry[] = aquavits.map((a) => {
    const scores = byAquavit.get(a.id) ?? [];
    const count = scores.length;
    return {
      aquavitId: a.id,
      name: a.name,
      average: count ? mean(scores) : null,
      count,
      min: count ? Math.min(...scores) : null,
      max: count ? Math.max(...scores) : null,
      stdDev: count >= 2 ? stdDev(scores) : null,
      rank: null,
      tied: false,
    };
  });

  entries.sort((a, b) => {
    if (a.average === null && b.average === null) return order.get(a.aquavitId)! - order.get(b.aquavitId)!;
    if (a.average === null) return 1;
    if (b.average === null) return -1;
    if (!same(a.average, b.average)) return b.average - a.average;
    if (a.count !== b.count) return b.count - a.count;
    return order.get(a.aquavitId)! - order.get(b.aquavitId)!;
  });

  let prev: LeaderboardEntry | null = null;
  entries.forEach((e, i) => {
    if (e.average === null) return;
    e.rank = prev && prev.average !== null && same(prev.average, e.average) ? prev.rank : i + 1;
    prev = e;
  });
  for (const e of entries) {
    if (e.rank !== null) e.tied = entries.some((o) => o !== e && o.rank === e.rank);
  }
  return entries;
}

// ─── Awards ─────────────────────────────────────────────────────────────────

export function computeAwards(attendees: StatAttendee[], aquavits: StatAquavit[], ratings: StatRating[]): Award[] {
  const awards: Award[] = [];
  const attendeeName = new Map(attendees.map((a) => [a.id, a.name]));
  const aquavitName = new Map(aquavits.map((a) => [a.id, a.name]));
  // Ignore ratings that point to deleted rows.
  const valid = ratings.filter((r) => attendeeName.has(r.attendeeId) && aquavitName.has(r.aquavitId));
  const byAquavit = groupScores(valid, "aquavitId");

  // ── Serious: best / worst / controversial ─────────────────────────────────
  const qualified = [...byAquavit.entries()]
    .filter(([, s]) => s.length >= STAT_RULES.minRatingsPerAquavit)
    .map(([id, s]) => ({ id, name: aquavitName.get(id)!, avg: mean(s), count: s.length, scores: s }));

  if (qualified.length >= STAT_RULES.minAquavitsToCompare) {
    const top = pickBest(qualified, (q) => q.avg, (a, b) => a > b)!;
    const bottom = pickBest(qualified, (q) => q.avg, (a, b) => a < b)!;
    if (!same(top.best, bottom.best)) {
      awards.push({
        key: "most-popular",
        category: "serious",
        emoji: "🏆",
        title: "Mest populære akevitt",
        winners: top.winners.map((w) => w.name),
        value: `${fmt(top.best, 2)} / 10`,
        detail: `Høyest snitt (${top.winners.map((w) => plural(w.count, "karakter", "karakterer")).join(", ")}).`,
      });
      awards.push({
        key: "worst-rated",
        category: "serious",
        emoji: "🪦",
        title: "Minst populære akevitt",
        winners: bottom.winners.map((w) => w.name),
        value: `${fmt(bottom.best, 2)} / 10`,
        detail: `Lavest snitt (${bottom.winners.map((w) => plural(w.count, "karakter", "karakterer")).join(", ")}).`,
      });
    }
  }

  const contested = qualified
    .filter((q) => q.count >= STAT_RULES.minRatingsForControversy)
    .map((q) => ({ ...q, sd: stdDev(q.scores) }))
    .filter((q) => q.sd > EPS);
  const controversial = pickBest(contested, (q) => q.sd, (a, b) => a > b);
  if (controversial) {
    const w = controversial.winners;
    awards.push({
      key: "most-controversial",
      category: "serious",
      emoji: "🌶️",
      title: "Mest omstridte akevitt",
      winners: w.map((x) => x.name),
      value: `±${fmt(controversial.best, 2)} poeng`,
      detail: `Størst sprik i meningene (standardavvik). Karakterene gikk ${w
        .map((x) => range(Math.min(...x.scores), Math.max(...x.scores)))
        .join(" og ")}.`,
    });
  }

  // ── Funny: generous / harsh (vs. the rest of the room, same aquavits) ─────
  const deviations = new Map<string, number[]>();
  for (const r of valid) {
    const scores = byAquavit.get(r.aquavitId)!;
    if (scores.length < STAT_RULES.minRatingsPerAquavit) continue;
    const othersMean = (scores.reduce((a, b) => a + b, 0) - r.score) / (scores.length - 1);
    const list = deviations.get(r.attendeeId) ?? [];
    list.push(r.score - othersMean);
    deviations.set(r.attendeeId, list);
  }
  const raters = [...deviations.entries()]
    .filter(([, d]) => d.length >= STAT_RULES.minRatingsPerRater)
    .map(([id, d]) => ({ id, name: attendeeName.get(id)!, bias: mean(d), n: d.length }));

  if (raters.length >= STAT_RULES.minRaters) {
    const generous = pickBest(raters, (r) => r.bias, (a, b) => a > b)!;
    if (generous.best >= STAT_RULES.minBias) {
      awards.push({
        key: "most-generous",
        category: "funny",
        emoji: "🎅",
        title: "Rausest med poengene",
        winners: generous.winners.map((w) => w.name),
        value: `${signed(generous.best)} poeng`,
        detail: "Ga i snitt så mye høyere karakter enn resten av gjengen på de samme akevittene. Elsker alt. Kanskje allerede litt brisen.",
      });
    }
    const harsh = pickBest(raters, (r) => r.bias, (a, b) => a < b)!;
    if (harsh.best <= -STAT_RULES.minBias) {
      awards.push({
        key: "harshest-critic",
        category: "funny",
        emoji: "🧐",
        title: "Strengeste kritiker",
        winners: harsh.winners.map((w) => w.name),
        value: `${signed(harsh.best)} poeng`,
        detail: "Ga i snitt så mye lavere karakter enn resten av gjengen på de samme akevittene. Ingenting er godt nok.",
      });
    }
  }

  // ── Funny: pairs of raters ────────────────────────────────────────────────
  const scoreOf = new Map<string, number>(); // `${attendee}|${aquavit}` → score
  for (const r of valid) scoreOf.set(`${r.attendeeId}|${r.aquavitId}`, r.score);
  const raterIds = [...new Set(valid.map((r) => r.attendeeId))].sort();
  const pairs: { names: string; diff: number; shared: number }[] = [];
  for (let i = 0; i < raterIds.length; i++) {
    for (let j = i + 1; j < raterIds.length; j++) {
      const diffs: number[] = [];
      for (const aq of aquavits) {
        const a = scoreOf.get(`${raterIds[i]}|${aq.id}`);
        const b = scoreOf.get(`${raterIds[j]}|${aq.id}`);
        if (a !== undefined && b !== undefined) diffs.push(Math.abs(a - b));
      }
      if (diffs.length >= STAT_RULES.minSharedForPair) {
        const [n1, n2] = [attendeeName.get(raterIds[i])!, attendeeName.get(raterIds[j])!].sort((x, y) => x.localeCompare(y));
        pairs.push({ names: `${n1} og ${n2}`, diff: mean(diffs), shared: diffs.length });
      }
    }
  }
  const fighters = pickBest(pairs, (p) => p.diff, (a, b) => a > b);
  if (fighters && fighters.best > EPS) {
    awards.push({
      key: "biggest-disagreement",
      category: "funny",
      emoji: "🥊",
      title: "Mest uenige",
      winners: fighters.winners.map((p) => p.names),
      value: `${fmt(fighters.best)} poeng fra hverandre`,
      detail: "De to som i snitt var mest uenige om akevittene begge smakte. La dem aldri velge restaurant sammen.",
    });
  }
  const soulmates = pickBest(pairs, (p) => p.diff, (a, b) => a < b);
  if (pairs.length >= 2 && soulmates && fighters && !same(soulmates.best, fighters.best)) {
    awards.push({
      key: "taste-twins",
      category: "funny",
      emoji: "💞",
      title: "Smakstvillinger",
      winners: soulmates.winners.map((p) => p.names),
      value: `${fmt(soulmates.best)} poeng fra hverandre`,
      detail: "Paret som i snitt lå nærmest hverandre. Mistenkelig samkjørte.",
    });
  }

  // ── Funny: fence-sitter (smallest spread of own scores) ───────────────────
  const byAttendee = groupScores(valid, "attendeeId");
  const steady = [...byAttendee.entries()]
    .filter(([, s]) => s.length >= STAT_RULES.minRatingsForFenceSitter)
    .map(([id, s]) => ({ name: attendeeName.get(id)!, sd: stdDev(s), min: Math.min(...s), max: Math.max(...s) }));
  if (steady.length >= STAT_RULES.minRaters) {
    const fence = pickBest(steady, (s) => s.sd, (a, b) => a < b)!;
    const loudest = pickBest(steady, (s) => s.sd, (a, b) => a > b)!;
    if (!same(fence.best, loudest.best)) {
      awards.push({
        key: "fence-sitter",
        category: "funny",
        emoji: "🪵",
        title: "Gjerdesitteren",
        winners: fence.winners.map((s) => s.name),
        value: `±${fmt(fence.best, 2)} poeng`,
        detail: `Minst sprik i egne karakterer (${fence.winners.map((s) => range(s.min, s.max)).join(" og ")}). Tar aldri stilling.`,
      });
    }
  }

  // ── Funny: chatterbox ─────────────────────────────────────────────────────
  const commentCounts = new Map<string, number>();
  for (const r of valid) {
    if (r.comment && r.comment.trim()) commentCounts.set(r.attendeeId, (commentCounts.get(r.attendeeId) ?? 0) + 1);
  }
  const talkers = [...commentCounts.entries()]
    .filter(([, n]) => n >= STAT_RULES.minCommentsForChatterbox)
    .map(([id, n]) => ({ name: attendeeName.get(id)!, n }));
  const chatter = pickBest(talkers, (t) => t.n, (a, b) => a > b);
  if (chatter) {
    awards.push({
      key: "chatterbox",
      category: "funny",
      emoji: "🗣️",
      title: "Skravlebøtta",
      winners: chatter.winners.map((t) => t.name),
      value: plural(chatter.best, "kommentar", "kommentarer"),
      detail: "Skrev flest smaksnotater. Hemingway med snapsglass.",
    });
  }

  return awards;
}

export function buildResults(attendees: StatAttendee[], aquavits: StatAquavit[], ratings: StatRating[]): Results {
  const valid = ratings.filter(
    (r) => attendees.some((a) => a.id === r.attendeeId) && aquavits.some((a) => a.id === r.aquavitId),
  );
  return {
    leaderboard: buildLeaderboard(aquavits, valid),
    awards: computeAwards(attendees, aquavits, valid),
    overall: {
      ratingCount: valid.length,
      raterCount: new Set(valid.map((r) => r.attendeeId)).size,
      average: valid.length ? mean(valid.map((r) => r.score)) : null,
    },
  };
}
