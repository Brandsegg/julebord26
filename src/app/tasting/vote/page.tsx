"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AquavitFactsPhone } from "@/components/AquavitInfo";
import { Leaderboard } from "@/components/Leaderboard";
import { Button, ErrorNote, Loading, Shell, Tag, buttonClass, useAction } from "@/components/ui";
import { api } from "@/lib/client/api";
import { getDeviceId } from "@/lib/client/device";
import { play } from "@/lib/client/sound";
import { useMe } from "@/lib/client/useMe";
import { useParty } from "@/lib/client/useParty";
import { dec } from "@/lib/format";
import { MAX_COMMENT } from "@/lib/limits";
import type { AquavitDTO, MyRating } from "@/lib/types";

const SCORE_LABELS = [
  "",
  "Malingstynner",
  "Bestemors hostesaft",
  "Anger på glass",
  "Tja, med dill",
  "Midt på treet",
  "Helt grei dram",
  "Nå snakker vi",
  "Verdt en skål",
  "Flytende jul",
  "Gift deg med meg",
];

interface Draft {
  aquavitId: string;
  score: number | null;
  comment: string;
  dirty: boolean;
}

function AquavitCard({ aquavit, total }: { aquavit: AquavitDTO; total: number }) {
  return (
    <div className="bg-pine p-5">
      <p className="font-display text-xs uppercase tracking-widest text-gold">
        Akevitt {aquavit.position} av {total}
      </p>
      <h1 className="mt-1 font-display text-[clamp(2rem,9vw,3rem)] uppercase leading-none wrap-break-word">{aquavit.name}</h1>
      {aquavit.facts ? (
        <>
          <p className="mt-2 text-gold italic">{aquavit.facts.tagline}</p>
          <div className="mt-4">
            <AquavitFactsPhone aquavit={aquavit} facts={aquavit.facts} />
          </div>
        </>
      ) : aquavit.imageUrl ? (
        <img src={aquavit.imageUrl} alt="" className="mt-4 max-h-[30vh] w-full bg-night/40 object-contain" loading="lazy" />
      ) : null}
      {aquavit.description ? <p className="mt-3 text-cream/80">{aquavit.description}</p> : null}
    </div>
  );
}

function MyScores({ aquavits, ratings }: { aquavits: AquavitDTO[]; ratings: MyRating[] }) {
  const tasted = aquavits.filter((a) => a.roundStatus !== "not_started");
  if (tasted.length === 0) return null;
  return (
    <div>
      <h2 className="mb-2 font-display text-sm uppercase tracking-widest text-cream/60">Mine karakterer</h2>
      <ul className="flex flex-col gap-1">
        {tasted.map((a) => {
          const r = ratings.find((x) => x.aquavitId === a.id);
          return (
            <li key={a.id} className="flex items-center justify-between gap-3 bg-coal px-3 py-2">
              <span className="truncate">{a.name}</span>
              <span className="shrink-0 font-display tabular-nums">
                {r ? <span className="text-gold">{r.score}</span> : <span className="text-cream/40">–</span>}
                {a.roundStatus === "closed" && a.average !== null ? (
                  <span className="ml-2 text-xs text-cream/50">snitt {dec(a.average)}</span>
                ) : null}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export default function VotePage() {
  const { state, live, error: loadError } = useParty();
  const { me, setMe, error: meError } = useMe(state?.session.version);
  const { busy, error, setError, run } = useAction();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [savedFlash, setSavedFlash] = useState<string | null>(null);

  const open = state?.aquavits.find((a) => a.roundStatus === "open") ?? null;
  const saved = open && me ? (me.ratings.find((r) => r.aquavitId === open.id) ?? null) : null;

  // Ding when a new round opens (not on first load).
  const prevOpen = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (!state) return;
    const id = open?.id ?? null;
    if (prevOpen.current !== undefined && id && id !== prevOpen.current) play("bell");
    prevOpen.current = id;
  }, [state, open?.id]);

  if (!state || !me) {
    const err = loadError ?? meError;
    return <Shell live={live} back={{ href: "/tasting", label: "Smaking" }}>{err ? <div className="mx-auto max-w-xl p-6"><ErrorNote>{err}</ErrorNote></div> : <Loading />}</Shell>;
  }

  if (!me.attendee) {
    return (
      <Shell live={live} back={{ href: "/tasting", label: "Smaking" }}>
        <div className="mx-auto flex max-w-lg flex-col gap-5 px-5 pt-6">
          <h1 className="font-display text-5xl uppercase leading-none">Hvem er du?</h1>
          <p className="text-cream/75">Denne mobilen er ikke påmeldt smakingen ennå.</p>
          <Link href="/tasting/join" className={buttonClass("gold", "xl")}>
            Bli med på smakingen →
          </Link>
        </div>
      </Shell>
    );
  }

  const total = state.aquavits.length;
  // Editable form state: the user's unsaved edits, otherwise their saved rating.
  const form: Draft =
    draft && open && draft.aquavitId === open.id && draft.dirty
      ? draft
      : { aquavitId: open?.id ?? "", score: saved?.score ?? null, comment: saved?.comment ?? "", dirty: false };
  const changed = form.dirty && (form.score !== (saved?.score ?? null) || form.comment.trim() !== (saved?.comment ?? ""));

  const lastClosed = [...state.aquavits].filter((a) => a.roundStatus === "closed").sort((a, b) => (b.closedAt ?? "").localeCompare(a.closedAt ?? ""))[0];
  const missedVote =
    !open && draft?.dirty && lastClosed && draft.aquavitId === lastClosed.id && !me.ratings.some((r) => r.aquavitId === lastClosed.id);

  const submit = () => {
    if (!open || form.score === null) return;
    const aquavitId = open.id;
    void run("rate", async () => {
      const res = await api<{ rating: MyRating }>("/api/tasting/rate", {
        json: { deviceId: getDeviceId(), aquavitId, score: form.score, comment: form.comment },
      });
      setMe({ ...me, ratings: [...me.ratings.filter((r) => r.aquavitId !== aquavitId), res.rating] });
      setDraft(null);
      setSavedFlash(aquavitId);
      play("ding");
    });
  };

  const edit = (patch: Partial<Draft>) => {
    setSavedFlash(null);
    setError(null);
    setDraft({ ...form, ...patch, dirty: true });
  };

  return (
    <Shell live={live} back={{ href: "/tasting", label: "Smaking" }} title={`Hei, ${me.attendee.name}`}>
      <div className="mx-auto flex max-w-lg flex-col gap-6 px-4 pt-2 pb-16">
        {state.session.tastingStatus === "setup" ? (
          <div className="bg-coal p-6 text-center">
            <p className="animate-wobble text-6xl">🥃</p>
            <h1 className="mt-3 font-display text-3xl uppercase">Du er med, {me.attendee.name}!</h1>
            <p className="mt-2 text-cream/70">
              La denne siden være åpen. Den første akevitten dukker opp her så snart admin starter smakingen.
            </p>
            <p className="mt-4 text-sm text-cream/50">{state.attendees.length} påmeldt</p>
          </div>
        ) : open ? (
          <>
            <AquavitCard aquavit={open} total={total} />

            <div>
              <div className="mb-2 flex items-baseline justify-between">
                <span className="font-display text-sm uppercase tracking-widest text-cream/60">Din karakter</span>
                <span className="font-display text-lg uppercase text-gold">{form.score ? SCORE_LABELS[form.score] : "Velg en"}</span>
              </div>
              <div className="grid grid-cols-5 gap-2" role="radiogroup" aria-label="Karakter fra 1 til 10">
                {Array.from({ length: 10 }, (_, i) => i + 1).map((s) => (
                  <button
                    key={s}
                    type="button"
                    role="radio"
                    aria-checked={form.score === s}
                    onClick={() => edit({ score: s })}
                    className={`h-16 font-display text-3xl transition-transform active:scale-90 ${
                      form.score === s ? "scale-105 bg-gold text-night" : "border-2 border-cream/20 bg-coal text-cream hover:border-gold"
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
              <div className="mt-1 flex justify-between text-xs uppercase tracking-wider text-cream/50">
                <span>1 = Forferdelig</span>
                <span>10 = Fantastisk</span>
              </div>
            </div>

            <label className="flex flex-col gap-2">
              <span className="font-display text-sm uppercase tracking-widest text-cream/60">Kommentar (valgfritt)</span>
              <textarea
                value={form.comment}
                onChange={(e) => edit({ comment: e.target.value.slice(0, MAX_COMMENT) })}
                rows={3}
                placeholder="Smaksnotater, fornærmelser, poesi…"
                className="w-full border-2 border-cream/20 bg-night px-3 py-2 text-lg text-cream placeholder:text-cream/30 focus:border-gold focus:outline-none"
              />
              <span className="self-end text-xs text-cream/40">
                {form.comment.length}/{MAX_COMMENT} · vises når runden er over
              </span>
            </label>

            <ErrorNote onClose={() => setError(null)}>{error}</ErrorNote>

            <Button size="xl" onClick={submit} busy={busy === "rate"} disabled={form.score === null || (!!saved && !changed)}>
              {saved ? (changed ? "Oppdater karakteren" : "Lagret ✓") : "Send inn"}
            </Button>

            <p className={`text-center ${saved ? "text-holly" : "text-cream/60"}`}>
              {saved ? (
                <>
                  {savedFlash === open.id ? <span className="animate-pop-in inline-block">🎉 </span> : null}
                  Du ga <strong className="text-gold">{saved.score}</strong>. Du kan endre det helt til runden stenges.
                </>
              ) : (
                "Ikke sendt inn ennå."
              )}
            </p>
          </>
        ) : state.session.tastingStatus === "in_progress" ? (
          <div className="flex flex-col gap-4">
            {missedVote ? <ErrorNote>For sent. Runden ble stengt før karakteren din ble lagret. Skål likevel!</ErrorNote> : null}
            {lastClosed ? (
              <div className="bg-coal p-5">
                <Tag tone="wine">Runden er stengt</Tag>
                <p className="mt-2 font-display text-3xl uppercase">{lastClosed.name}</p>
                <p className="mt-1 text-cream/75">
                  Snittet ble{" "}
                  <strong className="font-display text-2xl text-gold">{lastClosed.average !== null ? dec(lastClosed.average) : "–"}</strong> med{" "}
                  {lastClosed.ratingCount} {lastClosed.ratingCount === 1 ? "stemme" : "stemmer"}.
                </p>
                {(() => {
                  const mine = me.ratings.find((r) => r.aquavitId === lastClosed.id);
                  return <p className="text-cream/75">{mine ? <>Du ga <strong className="text-gold">{mine.score}</strong>.</> : "Du stemte ikke på denne."}</p>;
                })()}
              </div>
            ) : null}
            <div className="p-6 text-center">
              <p className="animate-wobble text-5xl">⏳</p>
              <p className="mt-2 font-display text-2xl uppercase">{lastClosed ? "Neste akevitt kommer snart…" : "Gjør klar glasset…"}</p>
              <p className="text-cream/60">Siden oppdaterer seg selv.</p>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <div className="bg-gold p-5 text-night">
              <p className="font-display text-sm uppercase tracking-widest">Det var det</p>
              <p className="font-display text-4xl uppercase leading-none">Se på storskjermen! 📺</p>
            </div>
            {state.results ? <Leaderboard entries={state.results.leaderboard} /> : null}
          </div>
        )}

        <MyScores aquavits={state.aquavits} ratings={me.ratings} />
      </div>
    </Shell>
  );
}
