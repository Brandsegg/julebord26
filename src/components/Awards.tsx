"use client";

import type { Award } from "@/lib/types";

const ROTATIONS = ["-rotate-1", "rotate-1", "-rotate-2", "rotate-[1.5deg]", "rotate-0", "-rotate-[1.5deg]"];

export function AwardCard({ award, index, big = false }: { award: Award; index: number; big?: boolean }) {
  const serious = award.category === "serious";
  return (
    <article
      className={`animate-pop-in ${ROTATIONS[index % ROTATIONS.length]} ${
        serious ? "border-t-8 border-gold bg-coal" : "border-t-8 border-candy bg-burgundy/60"
      } ${big ? "p-[1.6vh]" : "p-4"}`}
      style={{ animationDelay: `${index * 120}ms` }}
    >
      <div className="flex items-start gap-3">
        <span aria-hidden className={big ? "text-[5vh] leading-none" : "text-4xl leading-none"}>
          {award.emoji}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className={`font-display uppercase tracking-wide text-gold ${big ? "text-[2vh]" : "text-sm"}`}>{award.title}</h3>
          <p className={`font-display uppercase leading-tight text-cream ${big ? "text-[3vh]" : "text-xl"}`}>{award.winners.join(" · ")}</p>
          <p className={`font-display text-candy ${big ? "text-[2.2vh]" : "text-base"}`}>{award.value}</p>
        </div>
      </div>
      <p className={`mt-2 text-cream/70 ${big ? "text-[1.6vh]" : "text-sm"}`}>{award.detail}</p>
    </article>
  );
}

export function AwardsGrid({ awards, big = false }: { awards: Award[]; big?: boolean }) {
  if (awards.length === 0) {
    return <p className="text-cream/60">Det er ikke nok karakterer ennå til å dele ut priser uten å finne på ting.</p>;
  }
  return (
    <div className={`grid gap-4 ${big ? "grid-cols-3 gap-[1.6vh]" : "sm:grid-cols-2"}`}>
      {awards.map((a, i) => (
        <AwardCard key={a.key} award={a} index={i} big={big} />
      ))}
    </div>
  );
}
