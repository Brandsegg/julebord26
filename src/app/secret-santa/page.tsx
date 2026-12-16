"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Confetti } from "@/components/Confetti";
import { Button, ConfirmButton, ErrorNote, Loading, Shell, Tag, buttonClass, useAction } from "@/components/ui";
import { Wheel } from "@/components/Wheel";
import { adminAction } from "@/lib/client/api";
import { play } from "@/lib/client/sound";
import { useParty } from "@/lib/client/useParty";
import type { DrawDTO, WheelCandidate } from "@/lib/types";
import { finalRotation, rotationAt, segmentUnderPointer } from "@/lib/wheel";

type Phase = "idle" | "spinning" | "landed";

/**
 * Animate a draw from its server start time, so every screen (and a refreshed
 * page) shows the same wheel position. Sounds only play if this screen actually
 * watched the spin – not when loading a finished one.
 */
function useSpin(draw: DrawDTO | null, serverNow: () => number) {
  const [anim, setAnim] = useState<{ id: string | null; rotation: number; phase: Phase }>({ id: null, rotation: 0, phase: "idle" });

  const id = draw?.id ?? null;
  const count = draw?.candidates.length ?? 0;
  const winnerIndex = draw?.winnerIndex ?? 0;
  const landingOffset = draw?.landingOffset ?? 0.5;
  const extraTurns = draw?.extraTurns ?? 0;
  const durationMs = draw?.spinDurationMs ?? 0;
  const startedAt = draw?.spinStartedAt ?? 0;

  useEffect(() => {
    if (!id) return; // idle state is derived below
    const params = { candidateCount: count, winnerIndex, landingOffset, extraTurns, durationMs };
    const final = finalRotation(params);
    let raf = 0;
    let lastSeg = -1;
    let watched = false;

    const step = () => {
      const elapsed = serverNow() - startedAt;
      if (elapsed >= durationMs) {
        setAnim({ id, rotation: final, phase: "landed" });
        if (watched) {
          play("stop");
          setTimeout(() => play("fanfare"), 280);
        }
        return;
      }
      if (!watched) {
        watched = true;
        play("whoosh");
      }
      const rot = rotationAt(params, Math.max(0, elapsed));
      const seg = segmentUnderPointer(rot, count);
      if (seg !== lastSeg) {
        if (lastSeg !== -1 && count > 1) play("tick");
        lastSeg = seg;
      }
      setAnim({ id, rotation: rot, phase: "spinning" });
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [id, count, winnerIndex, landingOffset, extraTurns, durationMs, startedAt, serverNow]);

  return anim.id === id ? anim : { id, rotation: 0, phase: (id ? "spinning" : "idle") as Phase };
}

function sameSet(a: WheelCandidate[], b: WheelCandidate[]) {
  if (a.length !== b.length) return false;
  const ids = new Set(a.map((x) => x.id));
  return b.every((x) => ids.has(x.id) && a.find((y) => y.id === x.id)?.name === x.name);
}

function time(iso: string | null) {
  return iso ? new Date(iso).toLocaleTimeString("nb-NO", { hour: "2-digit", minute: "2-digit" }) : "";
}

export default function SecretSantaPage() {
  const { state, live, error: loadError, refresh, serverNow } = useParty();
  const { busy, error, setError, run } = useAction();

  const eligible = state?.secretSanta.eligible ?? [];
  const pending = state?.secretSanta.pending ?? null;
  const history = state?.secretSanta.history ?? [];
  const lastConfirmed = history.find((d) => d.status === "confirmed") ?? null;
  // Show the active spin; otherwise keep the last confirmed result on the wheel
  // as long as the participant list hasn't changed since.
  const shown = pending ?? (lastConfirmed && sameSet(lastConfirmed.candidates, eligible) ? lastConfirmed : null);
  const names = shown ? shown.candidates.map((c) => c.name) : eligible.map((e) => e.name);
  const spin = useSpin(shown, serverNow);
  const landed = shown !== null && spin.phase === "landed";
  const isAdmin = state?.isAdmin ?? false;

  if (!state) {
    return (
      <Shell live={live}>
        {loadError ? <div className="mx-auto max-w-xl p-6"><ErrorNote>{loadError}</ErrorNote></div> : <Loading />}
      </Shell>
    );
  }

  const act = (key: string, action: string, params: Record<string, unknown> = {}) =>
    run(key, async () => {
      await adminAction(action, params);
      await refresh();
    });

  return (
    <Shell live={live} title="Hemmelig nisse">
      {landed && shown ? <Confetti burstKey={`${shown.id}-${shown.status}`} /> : null}
      <div className="mx-auto grid max-w-[1500px] gap-8 px-4 pb-12 lg:grid-cols-[minmax(0,1.25fr)_minmax(320px,0.75fr)] lg:px-10">
        {/* ── Wheel ─────────────────────────────────────────────────── */}
        <section className="flex flex-col items-center">
          <h1 className="mb-2 text-center font-display text-[clamp(2rem,5vw,4rem)] uppercase leading-none">
            Hvem trekker <span className="text-gold">først?</span>
          </h1>
          <p className="mb-4 text-cream/60">
            {eligible.length} {eligible.length === 1 ? "person" : "personer"} på hjulet
          </p>
          <Wheel
            names={names}
            rotation={spin.rotation}
            highlight={landed && shown ? shown.winnerIndex : null}
            className="w-full max-w-[min(88vw,78vh)]"
          />
        </section>

        {/* ── Result + controls ─────────────────────────────────────── */}
        <section className="flex flex-col gap-6 lg:pt-16">
          <div className="min-h-40">
            {shown && spin.phase === "spinning" ? (
              <p className="animate-pulse font-display text-4xl uppercase text-gold">Snurrer…</p>
            ) : landed && shown ? (
              <div className="animate-pop-in bg-gold p-5 text-night">
                <p className="font-display text-sm uppercase tracking-widest">
                  {shown.status === "confirmed" ? "Nå er det offisielt" : shown.candidates.length === 1 ? "Ingen å konkurrere mot!" : "Hjulet har talt"}
                </p>
                <p className="mt-1 font-display text-[clamp(2.5rem,6vw,5rem)] uppercase leading-none wrap-break-word">{shown.winnerName}</p>
                <p className="mt-2 font-display text-lg uppercase">trekker den første pakken 🎁</p>
                {shown.status === "pending" ? (
                  <p className="mt-3 text-sm">{isAdmin ? "Bekreft for å gjøre det offisielt." : "Venter på at sjefsnissen skal bekrefte…"}</p>
                ) : null}
              </div>
            ) : lastConfirmed ? (
              <div className="bg-coal p-5">
                <p className="text-sm uppercase tracking-wider text-cream/60">Forrige resultat</p>
                <p className="font-display text-3xl uppercase text-gold">{lastConfirmed.winnerName}</p>
                <p className="text-cream/70">trakk først. Hjulet har endret seg siden da, så bare snurr igjen hvis du tør.</p>
              </div>
            ) : (
              <p className="font-display text-2xl uppercase text-cream/60">Hjulet venter…</p>
            )}
          </div>

          {isAdmin ? (
            <div className="flex flex-col gap-3 border-2 border-gold/40 p-4">
              <p className="font-display text-sm uppercase tracking-widest text-gold">Adminpanel</p>
              {eligible.length === 0 ? (
                <p className="text-cream/70">
                  Ingen er med ennå. Kryss av folk under{" "}
                  <Link href="/admin?tab=santa" className="text-gold underline">
                    Admin → Hemmelig nisse
                  </Link>
                  .
                </p>
              ) : null}
              {eligible.length === 1 ? <p className="text-cream/70">Bare én person på hjulet. Det blir en kort konkurranse.</p> : null}
              <div className="flex flex-wrap gap-3">
                {!pending ? (
                  <Button
                    size="xl"
                    className="animate-pulse-gold"
                    disabled={eligible.length === 0}
                    busy={busy === "spin"}
                    onClick={() => act("spin", "santa.spin")}
                  >
                    🎡 Snurr!
                  </Button>
                ) : null}
                {pending && landed ? (
                  <>
                    <Button
                      variant="pine"
                      size="lg"
                      busy={busy === "confirm"}
                      onClick={() =>
                        act("confirm", "santa.confirm", { drawId: pending.id }).then((ok) => {
                          if (ok) play("ding");
                        })
                      }
                    >
                      ✓ Bekreft {pending.winnerName}
                    </Button>
                    <ConfirmButton
                      size="lg"
                      confirmLabel="Forkast resultatet"
                      busy={busy === "discard"}
                      onConfirm={() => act("discard", "santa.discard", { drawId: pending.id })}
                    >
                      ↺ Forkast og snurr på nytt
                    </ConfirmButton>
                  </>
                ) : null}
              </div>
              <ErrorNote onClose={() => setError(null)}>{error}</ErrorNote>
            </div>
          ) : (
            <p className="text-sm text-cream/50">
              Er det du som styrer?{" "}
              <Link href="/admin" className="text-gold underline">
                Logg inn som admin
              </Link>{" "}
              for å snurre hjulet.
            </p>
          )}

          <div>
            <h2 className="mb-2 font-display text-sm uppercase tracking-widest text-cream/60">På hjulet</h2>
            <div className="flex flex-wrap gap-1.5">
              {eligible.length === 0 ? <span className="text-cream/50">Ingen ennå.</span> : null}
              {eligible.map((e) => (
                <Tag key={e.id} tone="dim" className="text-sm normal-case">
                  {e.name}
                </Tag>
              ))}
            </div>
          </div>

          <div>
            <h2 className="mb-2 font-display text-sm uppercase tracking-widest text-cream/60">Tidligere trekninger</h2>
            {history.length === 0 ? (
              <p className="text-cream/50">Ingen trekninger ennå.</p>
            ) : (
              <ol className="flex flex-col gap-1">
                {history.map((d) => (
                  <li key={d.id} className={`flex items-center justify-between gap-3 px-3 py-2 ${d.status === "confirmed" ? "bg-coal" : "bg-coal/40 text-cream/40"}`}>
                    <span className={d.status === "discarded" ? "line-through" : "font-display uppercase"}>{d.winnerName}</span>
                    <span className="text-xs uppercase tracking-wider">
                      {d.status === "confirmed" ? "✓ bekreftet" : "forkastet"} {time(d.decidedAt)}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </div>

          {!isAdmin ? null : (
            <Link href="/admin?tab=santa" className={buttonClass("ghost", "sm", "self-start")}>
              Administrer deltakere
            </Link>
          )}
        </section>
      </div>
    </Shell>
  );
}
