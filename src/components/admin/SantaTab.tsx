"use client";

import Link from "next/link";
import { Button, ErrorNote, buttonClass } from "@/components/ui";
import { ResetBox, Section, useAdmin, type TabProps } from "./common";

export function SantaTab({ state, refresh }: TabProps) {
  const { busy, error, setError, act } = useAdmin(refresh);
  const eligibleCount = state.secretSanta.eligible.length;
  const history = state.secretSanta.history;

  return (
    <div className="flex flex-col gap-6">
      <Section title={`Med i hemmelig nisse: ${eligibleCount} av ${state.attendees.length}`}>
        <p className="mb-3 text-cream/75">Kryss av for dem som er med. Bare de som er krysset av, havner på hjulet.</p>
        <div className="mb-3 flex flex-wrap gap-2">
          <Button size="sm" variant="ghost" busy={busy === "all"} onClick={() => void act("all", "attendee.setAllSecretSanta", { value: true })}>
            Velg alle
          </Button>
          <Button size="sm" variant="ghost" busy={busy === "none"} onClick={() => void act("none", "attendee.setAllSecretSanta", { value: false })}>
            Fjern alle
          </Button>
        </div>
        {state.attendees.length === 0 ? (
          <p className="text-cream/60">Ingen deltakere ennå. Legg dem til under Deltakere.</p>
        ) : (
          <ul className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
            {state.attendees.map((a) => (
              <li key={a.id}>
                <label className={`flex cursor-pointer items-center gap-3 px-3 py-2 ${a.secretSanta ? "bg-wine" : "bg-night/60"}`}>
                  <input
                    type="checkbox"
                    checked={a.secretSanta}
                    disabled={busy !== null}
                    onChange={(e) => void act(`t-${a.id}`, "attendee.setSecretSanta", { id: a.id, value: e.target.checked })}
                    className="h-5 w-5 accent-[#f2c14e]"
                  />
                  <span className="text-lg">{a.name}</span>
                </label>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-3">
          <ErrorNote onClose={() => setError(null)}>{error}</ErrorNote>
        </div>
      </Section>

      <Section title="Hjulet">
        <p className="mb-3 text-cream/75">Åpne hjulet på storskjermen. Så lenge du er logget inn, dukker knappene for å snurre og bekrefte opp der.</p>
        <Link href="/secret-santa" className={buttonClass("gold", "lg")}>
          🎡 Åpne hjulet
        </Link>
        {state.secretSanta.pending ? <p className="mt-3 text-gold">Et resultat venter på å bli bekreftet på hjulsiden.</p> : null}
        <h3 className="mt-6 mb-2 font-display text-sm uppercase tracking-widest text-cream/60">Historikk</h3>
        {history.length === 0 ? (
          <p className="text-cream/50">Ingen trekninger ennå.</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {history.map((d) => (
              <li key={d.id} className={`flex justify-between px-3 py-1.5 ${d.status === "confirmed" ? "bg-night/60" : "text-cream/40 line-through"}`}>
                <span>{d.winnerName}</span>
                <span className="text-xs uppercase">{d.status === "confirmed" ? "bekreftet" : d.status === "discarded" ? "forkastet" : "venter"}</span>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <ResetBox
        title="Nullstill hemmelig nisse"
        description="Sletter alle spinn og resultater. Deltakerne og avkrysningene blir værende. Smakingen påvirkes ikke."
        action="reset.secretSanta"
        refresh={refresh}
      />
    </div>
  );
}
