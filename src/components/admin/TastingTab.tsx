"use client";

import Link from "next/link";
import { AwardsGrid } from "@/components/Awards";
import { Leaderboard } from "@/components/Leaderboard";
import { Button, ConfirmButton, ErrorNote, Tag, buttonClass } from "@/components/ui";
import { play } from "@/lib/client/sound";
import { dec } from "@/lib/format";
import { ResetBox, Section, useAdmin, type TabProps } from "./common";

export function TastingTab({ state, refresh }: TabProps) {
  const { busy, error, setError, act } = useAdmin(refresh);
  const s = state.session;
  const aquavits = state.aquavits;
  const open = aquavits.find((a) => a.roundStatus === "open") ?? null;
  const next = aquavits.find((a) => a.roundStatus === "not_started") ?? null;
  const lastClosed = [...aquavits].filter((a) => a.roundStatus === "closed").sort((a, b) => (b.closedAt ?? "").localeCompare(a.closedAt ?? ""))[0] ?? null;
  const closedCount = aquavits.filter((a) => a.roundStatus === "closed").length;
  const voted = new Set(state.openRound?.votedAttendeeIds ?? []);
  const waiting = state.attendees.filter((a) => !voted.has(a.id));

  const ready = !s.registrationOpen && aquavits.length > 0;

  return (
    <div className="flex flex-col gap-6">
      <Section
        title="Styring av smakingen"
        aside={
          <span className="flex items-center gap-2">
            {s.tastingStatus === "setup" ? <Tag tone="dim">Oppsett</Tag> : s.tastingStatus === "in_progress" ? <Tag tone="pine">Pågår</Tag> : <Tag>Ferdig</Tag>}
            <Tag tone="dim">
              {closedCount} av {aquavits.length} smakt
            </Tag>
          </span>
        }
      >
        {s.tastingStatus === "setup" ? (
          <div className="flex flex-col gap-4">
            <ul className="flex flex-col gap-1 text-lg">
              <li>{state.attendees.length > 0 ? "✅" : "⬜"} {state.attendees.length} påmeldt</li>
              <li>
                {!s.registrationOpen ? "✅ Påmeldingen er låst" : "⬜ Lås påmeldingen først"}
                {s.registrationOpen ? (
                  <Button size="sm" variant="wine" className="ml-3" busy={busy === "lock"} onClick={() => void act("lock", "registration.set", { open: false })}>
                    🔒 Lås nå
                  </Button>
                ) : null}
              </li>
              <li>{aquavits.length > 0 ? "✅" : "⬜"} {aquavits.length} akevitter klare</li>
            </ul>
            <div>
              <Button size="xl" disabled={!ready} busy={busy === "start"} onClick={() => void act("start", "tasting.start")}>
                🥃 Start smakingen
              </Button>
            </div>
            <p className="text-sm text-cream/60">Ingen runde åpnes når du starter. Du åpner hver akevitt selv.</p>
          </div>
        ) : s.tastingStatus === "in_progress" ? (
          <div className="flex flex-col gap-5">
            {open ? (
              <div className="bg-pine p-4">
                <Tag>Åpen nå · {open.position} av {aquavits.length}</Tag>
                <p className="mt-2 font-display text-3xl uppercase">{open.name}</p>
                <p className="mt-1 text-lg">
                  Stemmer <strong className="font-display text-gold">{open.ratingCount} av {state.attendees.length}</strong> · snitt{" "}
                  <strong className="font-display text-gold">{open.average !== null ? dec(open.average, 2) : "–"}</strong>
                </p>
                {waiting.length ? (
                  <p className="mt-1 text-sm text-cream/75">Venter på: {waiting.map((a) => a.name).join(", ")}</p>
                ) : (
                  <p className="mt-1 text-sm text-gold">Alle har stemt.</p>
                )}
                <div className="mt-4">
                  <ConfirmButton
                    variant="wine"
                    size="lg"
                    confirmLabel={waiting.length ? `Steng likevel (${waiting.length} mangler)` : "Steng og vis resultatet"}
                    busy={busy === "close"}
                    onConfirm={() => void act("close", "tasting.close", { aquavitId: open.id })}
                  >
                    ⏹ Steng runden
                  </ConfirmButton>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-3">
                {next ? (
                  <Button
                    size="xl"
                    busy={busy === "open"}
                    onClick={() =>
                      void act("open", "tasting.open", { aquavitId: next.id }).then((ok) => {
                        if (ok) play("bell");
                      })
                    }
                  >
                    ▶ Åpne nr. {next.position}: {next.name}
                  </Button>
                ) : (
                  <ConfirmButton
                    variant="gold"
                    size="xl"
                    confirmLabel="Vis topplisten!"
                    busy={busy === "finish"}
                    onConfirm={() => void act("finish", "tasting.finish")}
                  >
                    🏆 Avslutt og vis topplisten
                  </ConfirmButton>
                )}
                {lastClosed ? (
                  <ConfirmButton confirmLabel={`Åpne ${lastClosed.name} igjen`} busy={busy === "reopen"} onConfirm={() => void act("reopen", "tasting.reopen", { aquavitId: lastClosed.id })}>
                    ↺ Angre stengingen av {lastClosed.name}
                  </ConfirmButton>
                ) : null}
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <p className="text-lg">Topplisten og prisene vises på storskjermen. 🎉</p>
            <div className="flex flex-wrap gap-3">
              <a href="/api/admin/report" className={buttonClass("gold", "lg")}>
                📄 Last ned PDF-rapport
              </a>
              <ConfirmButton confirmLabel="Ja, gjenåpne" busy={busy === "unfinish"} onConfirm={() => void act("unfinish", "tasting.unfinish")}>
                ↺ Gjenåpne smakingen
              </ConfirmButton>
            </div>
          </div>
        )}
        <div className="mt-4">
          <ErrorNote onClose={() => setError(null)}>{error}</ErrorNote>
        </div>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link href="/tasting/screen" className={buttonClass("ghost", "sm")}>
            📺 Storskjerm
          </Link>
          <Link href="/tasting/vote" className={buttonClass("ghost", "sm")}>
            📱 Stemmeside
          </Link>
        </div>
      </Section>

      <Section title="Runder">
        {aquavits.length === 0 ? (
          <p className="text-cream/60">Ingen akevitter ennå. Legg dem til under Akevitter.</p>
        ) : (
          <ol className="flex flex-col gap-1.5">
            {aquavits.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center gap-3 bg-night/60 px-3 py-2">
                <span className="w-6 font-display text-gold">{a.position}</span>
                <span className="flex-1 font-display uppercase">{a.name}</span>
                {a.roundStatus === "open" ? <Tag tone="pine">Åpen</Tag> : a.roundStatus === "closed" ? <Tag tone="wine">Stengt</Tag> : <Tag tone="dim">Ikke startet</Tag>}
                <span className="w-36 text-right text-sm text-cream/70">
                  {a.ratingCount ? `${a.average !== null ? dec(a.average, 2) : "–"} · ${a.ratingCount} ${a.ratingCount === 1 ? "stemme" : "stemmer"}` : "ingen stemmer"}
                </span>
                {s.tastingStatus === "in_progress" && !open && a.roundStatus === "not_started" && a.id !== next?.id ? (
                  <Button size="sm" variant="ghost" busy={busy === `open-${a.id}`} onClick={() => void act(`open-${a.id}`, "tasting.open", { aquavitId: a.id })}>
                    Åpne utenom tur
                  </Button>
                ) : null}
              </li>
            ))}
          </ol>
        )}
      </Section>

      {state.results ? (
        <Section
          title="Resultater (bare for admin)"
          aside={
            <a href="/api/admin/report" className={buttonClass("gold", "sm")}>
              📄 Eksporter PDF
            </a>
          }
        >
          <p className="mb-3 text-sm text-cream/60">
            Bare du ser dette til smakingen er avsluttet. {state.results.overall.ratingCount} karakterer, snitt totalt{" "}
            {state.results.overall.average !== null ? dec(state.results.overall.average, 2) : "–"}.
          </p>
          <Leaderboard entries={state.results.leaderboard} />
          <h3 className="mt-6 mb-3 font-display text-sm uppercase tracking-widest text-cream/60">Statistikk og priser</h3>
          <AwardsGrid awards={state.results.awards} />
        </Section>
      ) : null}

      <ResetBox
        title="Nullstill smakingen"
        description="Sletter alle karakterer og setter alle runder tilbake til «ikke startet». Deltakere, akevitter og hemmelig nisse blir værende."
        action="reset.tasting"
        refresh={refresh}
      />
    </div>
  );
}
