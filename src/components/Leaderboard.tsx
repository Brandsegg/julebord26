"use client";

import { dec } from "@/lib/format";
import type { LeaderboardEntry } from "@/lib/types";

/**
 * Ranked aquavit list. `revealed` = how many rows (counted from the bottom)
 * are visible, for the dramatic last-to-first reveal. Defaults to all.
 */
export function Leaderboard({ entries, revealed, big = false }: { entries: LeaderboardEntry[]; revealed?: number; big?: boolean }) {
  const shownFrom = revealed === undefined ? 0 : Math.max(0, entries.length - revealed);
  const rated = entries.filter((e) => e.average !== null);
  const lastRank = rated.length > 2 ? rated[rated.length - 1].rank : null;

  return (
    <ol className={`flex flex-col ${big ? "gap-[0.8vh]" : "gap-1.5"}`}>
      {entries.map((e, i) => {
        const visible = i >= shownFrom;
        const first = e.rank === 1;
        const last = e.rank !== null && e.rank === lastRank && !first;
        return (
          <li
            key={e.aquavitId}
            className={`relative grid grid-cols-[auto_1fr_auto] items-center gap-x-4 overflow-hidden px-4 ${
              big ? "py-[0.9vh]" : "py-2"
            } ${first ? "bg-gold text-night" : e.average === null ? "bg-ash/50 text-cream/50" : "bg-coal text-cream"} ${
              visible ? "animate-rise" : "invisible"
            }`}
          >
            {e.average !== null ? (
              <span
                aria-hidden
                className={`absolute inset-y-0 left-0 ${first ? "bg-amber/40" : "bg-wine/35"}`}
                style={{ width: `${(e.average / 10) * 100}%` }}
              />
            ) : null}
            <span className={`relative font-display tabular-nums ${big ? "w-[5vw] text-[3.2vh]" : "w-10 text-xl"}`}>
              {e.rank === null ? "–" : `${e.rank}${e.tied ? "=" : ""}`}
            </span>
            <span className={`relative min-w-0 truncate font-display uppercase ${big ? "text-[3.2vh]" : "text-lg"}`}>
              {first ? "👑 " : last ? "🪦 " : ""}
              {e.name}
            </span>
            <span className="relative text-right">
              <span className={`font-display tabular-nums ${big ? "text-[3.6vh]" : "text-2xl"}`}>
                {e.average === null ? "–" : dec(e.average, 2)}
              </span>
              <span className={`ml-2 opacity-70 ${big ? "text-[1.8vh]" : "text-xs"}`}>
                {e.count} {e.count === 1 ? "stemme" : "stemmer"}
              </span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}
