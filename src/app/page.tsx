"use client";

import Link from "next/link";
import { Shell } from "@/components/ui";
import { useParty } from "@/lib/client/useParty";
import type { PartyState } from "@/lib/types";

function tastingStatus(s: PartyState | null): string {
  if (!s) return "";
  const open = s.aquavits.find((a) => a.roundStatus === "open");
  if (s.session.tastingStatus === "finished") return "Results are in!";
  if (open) return `Now tasting: ${open.name}`;
  if (s.session.tastingStatus === "in_progress") return "Tasting in progress";
  if (s.session.registrationOpen) return `Registration open · ${s.attendees.length} in`;
  return `${s.attendees.length} tasters registered`;
}

function santaStatus(s: PartyState | null): string {
  if (!s) return "";
  const last = s.secretSanta.history.find((d) => d.status === "confirmed");
  if (s.secretSanta.pending) return "The wheel is spinning…";
  if (last) return `${last.winnerName} draws first!`;
  return `${s.secretSanta.eligible.length} on the wheel`;
}

export default function Home() {
  const { state, live } = useParty();

  return (
    <Shell live={live} back={null}>
      <div className="mx-auto flex min-h-[calc(100dvh-4rem)] max-w-6xl flex-col px-5 pb-10 md:px-10">
        <section className="relative mt-4 mb-10 text-center md:mt-10 md:mb-14">
          <span className="inline-block -rotate-3 bg-candy px-3 py-1 font-display text-sm uppercase tracking-widest text-night md:text-base">
            Julebord · December 2026
          </span>
          <h1 className="mt-4 font-display text-[clamp(3rem,12vw,9.5rem)] uppercase leading-[0.85] text-cream">
            Christmas
            <br />
            <span className="inline-block rotate-[-2deg] text-gold">Party</span>{" "}
            <span className="inline-block rotate-[3deg] text-wine [-webkit-text-stroke:2px_#f7eedd]">2026</span>
          </h1>
          <p className="mt-4 text-lg text-cream/70 md:text-xl">Pick your poison. 🎄🥃🎁</p>
        </section>

        <div className="grid flex-1 gap-6 md:grid-cols-2 md:gap-10">
          <Link
            href="/secret-santa"
            className="group relative block min-h-56 rotate-[-1deg] bg-wine p-6 text-cream transition-transform hover:rotate-0 hover:scale-[1.02] md:p-10"
          >
            <span aria-hidden className="absolute -top-5 -right-3 rotate-12 text-7xl transition-transform group-hover:rotate-[30deg] md:text-8xl">
              🎁
            </span>
            <span className="block font-display text-sm uppercase tracking-widest text-gold">Activity 01</span>
            <span className="mt-2 block font-display text-[clamp(2.4rem,6vw,4.5rem)] uppercase leading-none">Secret Santa</span>
            <span className="mt-3 block max-w-sm text-lg text-cream/85">Spin the wheel of destiny. Who gets to grab the first present?</span>
            <span className="mt-6 inline-block bg-night px-3 py-1 font-display text-sm uppercase text-gold">{santaStatus(state) || "…"}</span>
          </Link>

          <Link
            href="/tasting"
            className="group relative block min-h-56 rotate-[1deg] bg-pine p-6 text-cream ring-4 ring-holly ring-inset transition-transform hover:rotate-0 hover:scale-[1.02] md:p-10"
          >
            <span aria-hidden className="absolute -top-5 -right-3 -rotate-12 text-7xl transition-transform group-hover:-rotate-[30deg] md:text-8xl">
              🥃
            </span>
            <span className="block font-display text-sm uppercase tracking-widest text-gold">Activity 02</span>
            <span className="mt-2 block font-display text-[clamp(2.4rem,6vw,4.5rem)] uppercase leading-none">Aquavit Tasting</span>
            <span className="mt-3 block max-w-sm text-lg text-cream/85">Scan, sip, score. Live results on the big screen. No mercy.</span>
            <span className="mt-6 inline-block bg-night px-3 py-1 font-display text-sm uppercase text-gold">{tastingStatus(state) || "…"}</span>
          </Link>
        </div>

        <footer className="mt-10 flex flex-wrap items-center justify-center gap-6 text-sm uppercase tracking-wider text-cream/50">
          <Link href="/tasting/screen" className="hover:text-gold">
            📺 Big screen
          </Link>
          <Link href="/admin" className="hover:text-gold">
            🔐 Admin
          </Link>
        </footer>
      </div>
    </Shell>
  );
}
