"use client";

import Link from "next/link";
import { Shell } from "@/components/ui";
import { useParty } from "@/lib/client/useParty";
import type { PartyState } from "@/lib/types";

function tastingStatus(s: PartyState | null): string {
  if (!s) return "";
  const open = s.aquavits.find((a) => a.roundStatus === "open");
  if (s.session.tastingStatus === "finished") return "Resultatene er klare!";
  if (open) return `Smaker nå: ${open.name}`;
  if (s.session.tastingStatus === "in_progress") return "Smakingen er i gang";
  if (s.session.registrationOpen) return `Påmeldingen er åpen · ${s.attendees.length} påmeldt`;
  return `${s.attendees.length} påmeldt`;
}

function santaStatus(s: PartyState | null): string {
  if (!s) return "";
  const last = s.secretSanta.history.find((d) => d.status === "confirmed");
  if (s.secretSanta.pending) return "Hjulet snurrer…";
  if (last) return `${last.winnerName} trekker først!`;
  return `${s.secretSanta.eligible.length} på hjulet`;
}

export default function Home() {
  const { state, live } = useParty();

  return (
    <Shell live={live} back={null}>
      <div className="mx-auto flex min-h-[calc(100dvh-4rem)] max-w-6xl flex-col px-5 pb-10 md:px-10">
        <section className="relative mt-4 mb-10 text-center md:mt-10 md:mb-14">
          <span className="inline-block -rotate-3 bg-candy px-3 py-1 font-display text-sm uppercase tracking-widest text-night md:text-base">
            Velkommen til
          </span>
          <h1 className="mt-4 font-display text-[clamp(3rem,12vw,9.5rem)] uppercase leading-[0.85] text-cream">
            Julebord
            <br />
            <span className="inline-block rotate-[-2deg] text-gold">anno</span>{" "}
            <span className="inline-block rotate-[3deg] text-wine [-webkit-text-stroke:2px_#f7eedd]">2026</span>
          </h1>
          <p className="mt-4 text-lg text-cream/70 md:text-xl">Pakker eller akevitt? Ja takk, begge deler. 🎄🥃🎁</p>
        </section>

        <div className="grid flex-1 gap-6 md:grid-cols-2 md:gap-10">
          <Link
            href="/secret-santa"
            className="group relative block min-h-56 rotate-[-1deg] bg-wine p-6 text-cream transition-transform hover:rotate-0 hover:scale-[1.02] md:p-10"
          >
            <span aria-hidden className="absolute -top-5 -right-3 rotate-12 text-7xl transition-transform group-hover:rotate-[30deg] md:text-8xl">
              🎁
            </span>
            <span className="block font-display text-sm uppercase tracking-widest text-gold">Post 01</span>
            <span className="mt-2 block font-display text-[clamp(2.4rem,6vw,4.5rem)] uppercase leading-none">Hemmelig nisse</span>
            <span className="mt-3 block max-w-sm text-lg text-cream/85">Snurr skjebnehjulet og finn ut hvem som får ta den første pakken.</span>
            <span className="mt-6 inline-block bg-night px-3 py-1 font-display text-sm uppercase text-gold">{santaStatus(state) || "…"}</span>
          </Link>

          <Link
            href="/tasting"
            className="group relative block min-h-56 rotate-[1deg] bg-pine p-6 text-cream ring-4 ring-holly ring-inset transition-transform hover:rotate-0 hover:scale-[1.02] md:p-10"
          >
            <span aria-hidden className="absolute -top-5 -right-3 -rotate-12 text-7xl transition-transform group-hover:-rotate-[30deg] md:text-8xl">
              🥃
            </span>
            <span className="block font-display text-sm uppercase tracking-widest text-gold">Post 02</span>
            <span className="mt-2 block font-display text-[clamp(2.4rem,6vw,4.5rem)] uppercase leading-none">Akevitt&shy;smaking</span>
            <span className="mt-3 block max-w-sm text-lg text-cream/85">Skann, smak og gi karakter. Resultatene ruller inn på storskjermen. Ingen nåde.</span>
            <span className="mt-6 inline-block bg-night px-3 py-1 font-display text-sm uppercase text-gold">{tastingStatus(state) || "…"}</span>
          </Link>
        </div>

        <footer className="mt-10 flex flex-wrap items-center justify-center gap-6 text-sm uppercase tracking-wider text-cream/50">
          <Link href="/tasting/screen" className="hover:text-gold">
            📺 Storskjerm
          </Link>
          <Link href="/admin" className="hover:text-gold">
            🔐 Admin
          </Link>
        </footer>
      </div>
    </Shell>
  );
}
