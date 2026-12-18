// Shared DTOs between API routes and client components.

export type TastingStatus = "setup" | "in_progress" | "finished";
export type RoundStatus = "not_started" | "open" | "closed";
export type DrawStatus = "pending" | "confirmed" | "discarded";

export interface SessionInfo {
  id: string;
  name: string;
  eventDate: string | null;
  registrationOpen: boolean;
  tastingStatus: TastingStatus;
  soundEnabled: boolean;
  version: number;
}

export interface AttendeeDTO {
  id: string;
  name: string;
  secretSanta: boolean;
  /** True when a phone is linked to this attendee. */
  claimed: boolean;
}

export interface CommentDTO {
  attendeeName: string;
  score: number;
  comment: string;
}

/** Fact sheet for a known aquavit (see lib/aquavit-catalog.ts). */
export interface AquavitFacts {
  key: string;
  /** Name used when the admin adds it from the catalog. */
  name: string;
  /** Lower-case words that must all appear in an aquavit's name to link it. */
  match: string[];
  /** Bottle photo under /public. */
  image: string;
  /** One-liner from the label. */
  tagline: string;
  producer: string;
  origin: string;
  vintage: string | null;
  style: string;
  /** Percent alcohol by volume. */
  abv: number;
  /** Grams per litre. */
  sugar: number;
  volumeCl: number;
  priceNok: number;
  color: string;
  smell: string;
  taste: string;
  method: string;
  ingredients: string;
  foodPairing: string[];
  /** Vinmonopolet's characteristics, each on a scale of 0–12. */
  scales: { fullness: number; cask: number; spice: number };
  productNumber: string;
  url: string;
}

/** Slide for a home-made drink (see DRINKS in lib/aquavit-catalog.ts). */
export interface DrinkInfo {
  key: string;
  name: string;
  match: string[];
  tagline: string;
  ingredients: string[];
  /** A short, punchy line about how it was made. */
  story: string;
  /** Verdict, shown as a quote. */
  quote: string | null;
  /** Photos under /public. */
  images: string[];
}

export interface AquavitDTO {
  id: string;
  name: string;
  description: string | null;
  /** The uploaded photo, or the catalog's bottle photo when none was uploaded. */
  imageUrl: string | null;
  /** Fact sheet when the name matches a catalog entry. */
  facts: AquavitFacts | null;
  drink: DrinkInfo | null;
  displayOrder: number;
  /** 1-based position in the tasting order. */
  position: number;
  roundStatus: RoundStatus;
  openedAt: string | null;
  closedAt: string | null;
  ratingCount: number;
  average: number | null;
  /** Count of each score 1..10 (index 0 = score 1). Only for closed rounds. */
  distribution: number[] | null;
  /** Only populated once the round is closed. */
  comments: CommentDTO[];
}

export interface WheelCandidate {
  id: string;
  name: string;
}

export interface DrawDTO {
  id: string;
  status: DrawStatus;
  winnerAttendeeId: string | null;
  winnerName: string;
  candidates: WheelCandidate[];
  winnerIndex: number;
  landingOffset: number;
  extraTurns: number;
  spinDurationMs: number;
  /** Epoch ms (server clock). */
  spinStartedAt: number;
  decidedAt: string | null;
}

export interface LeaderboardEntry {
  aquavitId: string;
  name: string;
  average: number | null;
  count: number;
  min: number | null;
  max: number | null;
  stdDev: number | null;
  /** Competition rank ("1, 2, 2, 4"); null when unrated. */
  rank: number | null;
  tied: boolean;
}

export type AwardCategory = "serious" | "funny";

export interface Award {
  key: string;
  category: AwardCategory;
  title: string;
  /** One or more names (several when tied). */
  winners: string[];
  /** Short headline value, e.g. "+1.4 pts". */
  value: string;
  /** Explanation of how it was calculated. */
  detail: string;
}

export interface Results {
  leaderboard: LeaderboardEntry[];
  awards: Award[];
  overall: {
    ratingCount: number;
    raterCount: number;
    average: number | null;
  };
}

export interface PartyState {
  serverTime: number;
  isAdmin: boolean;
  session: SessionInfo;
  attendees: AttendeeDTO[];
  aquavits: AquavitDTO[];
  openRound: { aquavitId: string; votedAttendeeIds: string[] } | null;
  secretSanta: {
    eligible: WheelCandidate[];
    pending: DrawDTO | null;
    history: DrawDTO[];
  };
  /** Public once the tasting is finished; always present for the admin. */
  results: Results | null;
}

export interface MyRating {
  aquavitId: string;
  score: number;
  comment: string | null;
}

export interface MeResponse {
  attendee: { id: string; name: string } | null;
  ratings: MyRating[];
}
