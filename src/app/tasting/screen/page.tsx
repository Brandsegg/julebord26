"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatedNumber } from "@/components/AnimatedNumber";
import { AquavitFactsCompact, AquavitPresentation, BottleCard, DrinkPresentation } from "@/components/AquavitInfo";
import { AwardsGrid } from "@/components/Awards";
import { Confetti } from "@/components/Confetti";
import { Leaderboard } from "@/components/Leaderboard";
import { useSound } from "@/components/MuteButton";
import { QrCode, isLocalUrl, useAbsoluteUrl } from "@/components/QrCode";
import { ErrorNote, Loading, Shell } from "@/components/ui";
import { play } from "@/lib/client/sound";
import { useParty } from "@/lib/client/useParty";
import { dec } from "@/lib/format";
import type { AquavitDTO, Award, PartyState, Results } from "@/lib/types";

// All sizes use vh/vw so the screen fills a TV/projector without scrolling.

function Kicker({ children, tone = "gold" }: { children: React.ReactNode; tone?: "gold" | "candy" | "holly" }) {
  const bg = tone === "gold" ? "bg-gold text-night" : tone === "candy" ? "bg-candy text-night" : "bg-holly text-cream";
  return <span className={`inline-block self-start -rotate-2 px-[1vw] py-[0.4vh] font-display text-[2.2vh] uppercase tracking-widest ${bg}`}>{children}</span>;
}

function RegistrationView({ state }: { state: PartyState }) {
  const joinUrl = useAbsoluteUrl("/tasting/join");
  return (
    <div className="grid h-full grid-cols-[1.3fr_1fr] items-center gap-[4vw] px-[4vw]">
      <div>
        <Kicker>Akevittsmaking</Kicker>
        <h1 className="mt-[2vh] font-display text-[11vh] uppercase leading-[0.9]">
          Skann for å <span className="text-gold">bli med</span>
        </h1>
        <p className="mt-[2vh] text-[3vh] text-cream/75">Skann koden med mobilen og skriv inn navnet ditt.</p>
        <p className="mt-[4vh] font-display text-[14vh] leading-none text-gold tabular-nums">
          {state.attendees.length}
          <span className="ml-[1vw] text-[4vh] text-cream">påmeldt</span>
        </p>
        <div className="mt-[2vh] flex max-h-[24vh] flex-wrap gap-[0.6vw] overflow-hidden">
          {state.attendees.map((a) => (
            <span key={a.id} className="animate-pop-in bg-coal px-[0.8vw] py-[0.4vh] text-[2.4vh]">
              {a.name}
            </span>
          ))}
        </div>
      </div>
      <div className="flex flex-col items-center">
        <div className="w-[min(36vw,64vh)] rotate-1 bg-cream p-[1vh]">
          <QrCode url={joinUrl} />
        </div>
        {isLocalUrl(joinUrl) ? (
          <p className="mt-[1vh] max-w-[34vw] text-center text-[1.8vh] text-candy">
            Denne QR-koden peker til localhost, og den når ikke mobilene. Sett NEXT_PUBLIC_SITE_URL eller åpne den publiserte adressen.
          </p>
        ) : null}
      </div>
    </div>
  );
}

function WaitingView({ state, title, subtitle }: { state: PartyState; title: string; subtitle: string }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-[3vh] px-[4vw] text-center">
      <h1 className="font-display text-[9vh] uppercase leading-none">{title}</h1>
      <p className="text-[3.2vh] text-cream/75">{subtitle}</p>
      <p className="font-display text-[3vh] uppercase text-gold">
        {state.attendees.length} smakere · {state.aquavits.length} akevitter
      </p>
    </div>
  );
}

function AquavitVisual({ aquavit }: { aquavit: AquavitDTO }) {
  return aquavit.imageUrl ? <img src={aquavit.imageUrl} alt="" className="max-h-[38vh] w-full object-contain" /> : null;
}

/** How long the fact-sheet presentation stays up after a round opens. */
const PRESENTATION_MS = 90_000;

type RoundMode = "presentation" | "live";

/**
 * An open round. Catalog aquavits open with a full-screen presentation, then
 * switch to the live voting view after PRESENTATION_MS (timed from `openedAt`, so
 * a reload lands in the same place) or once everyone has voted. The buttons
 * switch by hand.
 */
function RoundView({ state, aquavit, serverNow }: { state: PartyState; aquavit: AquavitDTO; serverNow: () => number }) {
  const { facts, drink } = aquavit;
  const total = state.attendees.length;
  const allVoted = total > 0 && aquavit.ratingCount >= total;
  const openedAt = aquavit.openedAt ? Date.parse(aquavit.openedAt) : null;
  const [picked, setPicked] = useState<RoundMode | null>(null);
  const [timeUp, setTimeUp] = useState(() => openedAt === null || serverNow() - openedAt >= PRESENTATION_MS);

  useEffect(() => {
    if (timeUp || openedAt === null) return;
    const t = setTimeout(() => setTimeUp(true), Math.max(0, openedAt + PRESENTATION_MS - serverNow()));
    return () => clearTimeout(t);
  }, [timeUp, openedAt, serverNow]);

  if (!facts && !drink) return <LiveRoundView state={state} aquavit={aquavit} />;
  const mode: RoundMode = picked ?? (timeUp || allVoted ? "live" : "presentation");

  return (
    <div className="relative h-full">
      {mode === "presentation" ? (
        facts ? (
          <AquavitPresentation aquavit={aquavit} facts={facts} total={state.aquavits.length} votes={aquavit.ratingCount} voters={total} />
        ) : (
          <DrinkPresentation aquavit={aquavit} drink={drink!} total={state.aquavits.length} votes={aquavit.ratingCount} voters={total} />
        )
      ) : (
        <LiveRoundView state={state} aquavit={aquavit} />
      )}
      <div className="absolute right-[4vw] bottom-[0.6vh] flex gap-[0.6vw] text-[1.6vh] uppercase">
        {(["presentation", "live"] as const).map((m) => (
          <button key={m} type="button" onClick={() => setPicked(m)} className={`px-[0.8vw] py-[0.3vh] ${mode === m ? "bg-gold text-night" : "bg-coal/80 text-cream/70"}`}>
            {m === "presentation" ? "Presentasjon" : "Live"}
          </button>
        ))}
      </div>
    </div>
  );
}

function LiveRoundView({ state, aquavit }: { state: PartyState; aquavit: AquavitDTO }) {
  const voteUrl = useAbsoluteUrl("/tasting/vote");
  const total = state.attendees.length;
  const voted = new Set(state.openRound?.votedAttendeeIds ?? []);
  const waiting = state.attendees.filter((a) => !voted.has(a.id));
  const pct = total ? Math.min(100, (aquavit.ratingCount / total) * 100) : 0;
  const facts = aquavit.facts;

  return (
    <div className="grid h-full grid-cols-[1.15fr_1fr] gap-[4vw] px-[4vw] pb-[3vh]">
      <div className="flex min-w-0 flex-col justify-center">
        <Kicker tone="holly">
          Akevitt {aquavit.position} av {state.aquavits.length} · smakes nå
        </Kicker>
        <h1
          className={`mt-[2vh] font-display uppercase leading-[0.88] wrap-break-word ${facts ? "text-[clamp(4vh,8.5vh,11vw)]" : "text-[clamp(4vh,11vh,14vw)]"}`}
        >
          {aquavit.name}
        </h1>
        {facts ? (
          <div className="mt-[3vh] grid grid-cols-[auto_1fr] items-center gap-[2vw]">
            <BottleCard src={aquavit.imageUrl ?? facts.image} blend={aquavit.imageUrl === facts.image} className="h-[44vh] w-[min(13vw,18vh)] -rotate-2" />
            <AquavitFactsCompact facts={facts} />
          </div>
        ) : (
          <div className="mt-[3vh]">
            <AquavitVisual aquavit={aquavit} />
          </div>
        )}
        {aquavit.description ? <p className="mt-[2vh] line-clamp-3 text-[2.8vh] text-cream/80">{aquavit.description}</p> : null}
      </div>

      <div className="flex min-w-0 flex-col justify-center gap-[3vh]">
        <div className="bg-coal p-[3vh]">
          <p className="font-display text-[2.4vh] uppercase tracking-widest text-cream/60">Snittet akkurat nå</p>
          <p className="font-display leading-none text-gold">
            {aquavit.average === null ? (
              <span className="text-[20vh]">–</span>
            ) : (
              <AnimatedNumber value={aquavit.average} className="text-[20vh]" />
            )}
            <span className="ml-[1vw] text-[5vh] text-cream/70">/ 10</span>
          </p>
        </div>

        <div>
          <div className="flex items-baseline justify-between font-display uppercase">
            <span className="text-[2.6vh] text-cream/60">Stemmer</span>
            <span className="text-[6vh] tabular-nums">
              {aquavit.ratingCount} <span className="text-cream/50">/ {total}</span>
            </span>
          </div>
          <div className="mt-[1vh] h-[3vh] bg-ash">
            <div className="h-full bg-holly transition-[width] duration-700" style={{ width: `${pct}%` }} />
          </div>
        </div>

        <div className="flex items-end justify-between gap-[2vw]">
          <div className="min-w-0">
            {waiting.length === 0 && total > 0 ? (
              <p className="font-display text-[3.4vh] uppercase text-holly">Alle har stemt</p>
            ) : (
              <>
                <p className="text-[2vh] uppercase tracking-widest text-cream/50">Har ikke stemt ennå</p>
                <div className="mt-[0.6vh] flex max-h-[14vh] flex-wrap gap-[0.5vw] overflow-hidden">
                  {waiting.map((a) => (
                    <span key={a.id} className="bg-wine/60 px-[0.6vw] py-[0.3vh] text-[2.2vh]">
                      {a.name}
                    </span>
                  ))}
                </div>
              </>
            )}
          </div>
          <div className="w-[12vh] shrink-0 text-center">
            <QrCode url={voteUrl} />
            <p className="text-[1.4vh] uppercase text-cream/50">Mistet siden?</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function Distribution({ counts }: { counts: number[] }) {
  const max = Math.max(1, ...counts);
  return (
    <div className="flex h-[16vh] items-end gap-[0.5vw]">
      {counts.map((c, i) => (
        <div key={i} className="flex flex-1 flex-col items-center justify-end gap-[0.4vh]">
          {c ? <span className="text-[1.8vh] tabular-nums text-cream/70">{c}</span> : null}
          <div
            className={`w-full ${i >= 7 ? "bg-holly" : i >= 4 ? "bg-gold" : "bg-wine"}`}
            style={{ height: `${(c / max) * 11}vh`, minHeight: c ? "0.6vh" : 0 }}
          />
          <span className="font-display text-[1.8vh] text-cream/60">{i + 1}</span>
        </div>
      ))}
    </div>
  );
}

function ResultView({ state, aquavit }: { state: PartyState; aquavit: AquavitDTO }) {
  const next = state.aquavits.find((a) => a.roundStatus === "not_started");
  const comments = aquavit.comments;
  const dense = comments.length > 8;
  return (
    <div className="grid h-full grid-cols-[1fr_1.25fr] gap-[4vw] px-[4vw] pb-[3vh]">
      <div className="flex min-w-0 flex-col justify-center">
        <Kicker tone="candy">Runde {aquavit.position} · resultat</Kicker>
        <h1 className="mt-[2vh] font-display text-[9vh] uppercase leading-[0.9] wrap-break-word">{aquavit.name}</h1>
        <p className="mt-[2vh] font-display leading-none text-gold">
          <span className="text-[17vh] tabular-nums">{aquavit.average === null ? "–" : dec(aquavit.average)}</span>
          <span className="ml-[1vw] text-[4.5vh] text-cream/70">/ 10</span>
        </p>
        <p className="text-[2.6vh] text-cream/70">
          fra {aquavit.ratingCount} {aquavit.ratingCount === 1 ? "stemme" : "stemmer"}
        </p>
        {aquavit.distribution ? (
          <div className="mt-[3vh]">
            <Distribution counts={aquavit.distribution} />
          </div>
        ) : null}
        <p className="mt-[3vh] font-display text-[2.8vh] uppercase text-cream/80">
          {next ? (
            <>
              Neste ut: akevitt <span className="text-gold">{next.position}</span> av {state.aquavits.length}
            </>
          ) : (
            "Det var den siste. Resultatene kommer straks."
          )}
        </p>
      </div>
      <div className="flex min-w-0 flex-col justify-center">
        <p className="mb-[1.5vh] font-display text-[2.4vh] uppercase tracking-widest text-cream/60">Dette sa folk</p>
        {comments.length === 0 ? (
          <p className="text-[3vh] text-cream/50">Ingen kommentarer på denne.</p>
        ) : (
          <div className={`max-h-[75vh] overflow-hidden ${dense ? "columns-2 gap-[1.5vw]" : "flex flex-col gap-[1.4vh]"}`}>
            {comments.map((c, i) => (
              <figure
                key={i}
                className={`mb-[1.4vh] break-inside-avoid animate-rise bg-coal ${dense ? "p-[1.2vh]" : "p-[1.8vh]"} ${i % 2 ? "rotate-[0.6deg]" : "-rotate-[0.6deg]"}`}
                style={{ animationDelay: `${i * 90}ms` }}
              >
                <blockquote className={dense ? "text-[2.1vh]" : "text-[3vh]"}>«{c.comment}»</blockquote>
                <figcaption className={`mt-[0.6vh] font-display uppercase text-gold ${dense ? "text-[1.6vh]" : "text-[2vh]"}`}>
                  {c.attendeeName} · {c.score}/10
                </figcaption>
              </figure>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/** Awards that are presented one by one before the full grid is shown, in this order. */
const CEREMONY_KEYS = ["most-popular", "worst-rated", "most-controversial", "most-generous", "harshest-critic", "biggest-disagreement", "taste-twins"];

function CeremonyCard({ award, revealed, number, total }: { award: Award; revealed: boolean; number: number; total: number }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-[3vh] text-center">
      {revealed ? <Confetti burstKey={`award-${award.key}`} count={90} /> : null}
      <Kicker tone={award.category === "serious" ? "gold" : "candy"}>
        Pris {number} av {total}
      </Kicker>
      <h2 className="animate-pop-in font-display text-[9vh] uppercase leading-none text-gold">{award.title}</h2>
      {revealed ? (
        <div className="animate-pop-in flex flex-col items-center gap-[2vh]">
          <p className="max-w-[88vw] font-display text-[13vh] uppercase leading-[0.9] text-cream wrap-break-word">{award.winners.join(" · ")}</p>
          <p className="font-display text-[5vh] text-candy">{award.value}</p>
          <p className="max-w-[60vw] text-[2.8vh] text-cream/70">{award.detail}</p>
        </div>
      ) : (
        <p className="animate-pulse font-display text-[13vh] leading-[0.9] text-cream/30">?</p>
      )}
    </div>
  );
}

function FinaleView({ results, witnessed }: { results: Results; witnessed: boolean }) {
  const n = results.leaderboard.length;
  const [revealed, setRevealed] = useState(0);
  const [slide, setSlide] = useState<"board" | "ceremony" | "awards">("board");
  const [run, setRun] = useState(0);
  // Two steps per award: even = title only, odd = winner revealed.
  const [step, setStep] = useState(0);
  const [presented, setPresented] = useState(false);
  const ceremony = CEREMONY_KEYS.flatMap((key) => results.awards.filter((a) => a.key === key));
  const steps = ceremony.length * 2;
  const needsCeremony = !presented && steps > 0;

  // Reveal last place first, one row at a time, after a drumroll.
  useEffect(() => {
    if (witnessed || run > 0) play("reveal");
    let count = 0;
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      count += 1;
      setRevealed(count);
      if (count < n) timer = setTimeout(tick, count >= n - 3 ? 1600 : 900);
      else play("fanfare");
    };
    timer = setTimeout(tick, 1800);
    return () => clearTimeout(timer);
  }, [n, run, witnessed]);

  const done = revealed >= n;
  const clickable = slide === "ceremony" || (slide === "board" && done && needsCeremony);
  const advance = () => {
    if (!clickable) return;
    if (slide === "board") {
      setSlide("ceremony");
    } else if (step + 1 < steps) {
      if (step % 2 === 0) play("fanfare");
      setStep(step + 1);
    } else {
      setPresented(true);
      setSlide("awards");
    }
  };

  // Keyboard and presentation clickers.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || (e.target instanceof Element && e.target.closest("button, a"))) return;
      if ([" ", "Enter", "ArrowRight", "PageDown"].includes(e.key)) {
        e.preventDefault();
        advance();
      } else if (slide === "ceremony" && ["ArrowLeft", "PageUp"].includes(e.key)) {
        setStep(Math.max(0, step - 1));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // Alternate between leaderboard and awards, but only after the awards have been presented.
  useEffect(() => {
    if (!done || needsCeremony || slide === "ceremony" || results.awards.length === 0) return;
    const t = setTimeout(() => setSlide((s) => (s === "board" ? "awards" : "board")), slide === "board" ? 25_000 : 30_000);
    return () => clearTimeout(t);
  }, [done, needsCeremony, slide, results.awards.length]);

  const winner = results.leaderboard[0];

  return (
    <div className="flex h-full flex-col px-[4vw] pb-[2vh]">
      {done && winner && winner.average !== null ? <Confetti burstKey={`finale-${run}`} count={140} /> : null}
      <div className="flex items-end justify-between gap-[2vw]">
        <div>
          <Kicker>Resultatene er klare</Kicker>
          <h1 className="mt-[1vh] font-display text-[7.5vh] uppercase leading-none">
            {slide === "board" ? (
              <>
                Endelig <span className="text-gold">toppliste</span>
              </>
            ) : (
              <>
                Kveldens <span className="text-candy">priser</span>
              </>
            )}
          </h1>
        </div>
        <div className="flex gap-[0.6vw] text-[1.8vh] uppercase">
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              setSlide("board");
            }}
            className={`px-[0.8vw] py-[0.5vh] ${slide === "board" ? "bg-gold text-night" : "bg-coal"}`}>
            Toppliste
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              setSlide(needsCeremony ? "ceremony" : "awards");
            }}
            className={`px-[0.8vw] py-[0.5vh] ${slide !== "board" ? "bg-gold text-night" : "bg-coal"}`}
          >
            Priser
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              setSlide("board");
              setRevealed(0);
              setStep(0);
              setPresented(false);
              setRun((r) => r + 1);
            }}
            className="bg-coal px-[0.8vw] py-[0.5vh]"
          >
            ↺ Spill av igjen
          </button>
        </div>
      </div>
      <div className={`mt-[2.5vh] min-h-0 flex-1 overflow-hidden ${clickable ? "cursor-pointer select-none" : ""}`} onClick={advance}>
        {slide === "board" ? (
          <Leaderboard entries={results.leaderboard} revealed={revealed} big />
        ) : slide === "ceremony" && ceremony.length ? (
          <CeremonyCard key={ceremony[Math.floor(step / 2)]?.key} award={ceremony[Math.min(Math.floor(step / 2), ceremony.length - 1)]} revealed={step % 2 === 1} number={Math.floor(step / 2) + 1} total={ceremony.length} />
        ) : (
          <AwardsGrid awards={results.awards} big />
        )}
      </div>
      {slide === "board" && done ? (
        <p className="mt-[1vh] text-[1.8vh] text-cream/50">
          {results.overall.ratingCount} karakterer fra {results.overall.raterCount} smakere · snitt totalt{" "}
          {results.overall.average !== null ? dec(results.overall.average, 2) : "–"}
          {results.leaderboard.some((e) => e.tied) ? " · «=» betyr delt plass" : ""}
          {needsCeremony ? " · Klikk for prisene" : ""}
        </p>
      ) : null}
    </div>
  );
}

/** Plays sounds for live events the big screen witnesses (not on first load). */
function useScreenSounds(state: PartyState | null) {
  const prev = useRef<{ open: string | null; votes: number; attendees: number; status: string } | null>(null);
  useEffect(() => {
    if (!state) return;
    const open = state.aquavits.find((a) => a.roundStatus === "open") ?? null;
    const now = { open: open?.id ?? null, votes: open?.ratingCount ?? 0, attendees: state.attendees.length, status: state.session.tastingStatus };
    const p = prev.current;
    if (p) {
      if (now.open && now.open !== p.open) play("bell");
      else if (!now.open && p.open) play("drumroll");
      else if (now.open && now.votes > p.votes) play("pop");
      if (now.status === "setup" && now.attendees > p.attendees) play("pop");
    }
    prev.current = now;
  }, [state]);
}

export default function ScreenPage() {
  const { state, live, error, serverNow } = useParty();
  const sound = useSound();
  useScreenSounds(state);

  // Was the "finished" transition seen live (→ play the reveal sound)?
  const seenStatus = useRef<string | null>(null);
  const [finaleWitnessed, setFinaleWitnessed] = useState(false);
  useEffect(() => {
    if (!state) return;
    if (seenStatus.current && seenStatus.current !== "finished" && state.session.tastingStatus === "finished") setFinaleWitnessed(true);
    seenStatus.current = state.session.tastingStatus;
  }, [state]);

  let body: React.ReactNode;
  if (!state) {
    body = error ? (
      <div className="mx-auto max-w-xl p-6">
        <ErrorNote>{error}</ErrorNote>
      </div>
    ) : (
      <Loading />
    );
  } else {
    const s = state.session;
    const open = state.aquavits.find((a) => a.roundStatus === "open");
    const lastClosed = state.aquavits
      .filter((a) => a.roundStatus === "closed")
      .sort((a, b) => (b.closedAt ?? "").localeCompare(a.closedAt ?? ""))[0];

    if (s.tastingStatus === "setup") {
      body = s.registrationOpen ? (
        <RegistrationView state={state} />
      ) : (
        <WaitingView state={state} title="Påmeldingen er stengt" subtitle="Gjør klar glassene. Den første akevitten kommer straks." />
      );
    } else if (s.tastingStatus === "in_progress") {
      body = open ? (
        <RoundView key={open.id} state={state} aquavit={open} serverNow={serverNow} />
      ) : lastClosed ? (
        <ResultView key={lastClosed.id} state={state} aquavit={lastClosed} />
      ) : (
        <WaitingView state={state} title={`Akevitt 1 av ${state.aquavits.length}`} subtitle="Kommer straks. Gjør klar glassene!" />
      );
    } else if (state.results) {
      body = <FinaleView results={state.results} witnessed={finaleWitnessed} />;
    } else {
      body = <Loading />;
    }
  }

  return (
    <Shell live={live} title="Akevittsmaking" back={{ href: "/tasting", label: "Avslutt" }} className="h-[calc(100dvh-3.5rem)]">
      {body}
      {sound.globalEnabled && !sound.localMuted && !sound.unlocked ? (
        <p className="fixed bottom-3 left-3 z-30 bg-coal/90 px-3 py-1 text-xs uppercase tracking-wider text-cream/70">Klikk hvor som helst for å slå på lyden</p>
      ) : null}
    </Shell>
  );
}
