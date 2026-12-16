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
      <Section title={`Secret Santa participants: ${eligibleCount} / ${state.attendees.length}`}>
        <p className="mb-3 text-cream/75">Tick who is in the Secret Santa. Only ticked attendees appear on the wheel.</p>
        <div className="mb-3 flex flex-wrap gap-2">
          <Button size="sm" variant="ghost" busy={busy === "all"} onClick={() => void act("all", "attendee.setAllSecretSanta", { value: true })}>
            Select all
          </Button>
          <Button size="sm" variant="ghost" busy={busy === "none"} onClick={() => void act("none", "attendee.setAllSecretSanta", { value: false })}>
            Select none
          </Button>
        </div>
        {state.attendees.length === 0 ? (
          <p className="text-cream/60">No attendees yet – add them on the Attendees tab.</p>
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

      <Section title="The wheel">
        <p className="mb-3 text-cream/75">Open the wheel on the big screen. While you&apos;re logged in, the spin and confirm buttons appear there.</p>
        <Link href="/secret-santa" className={buttonClass("gold", "lg")}>
          🎡 Open the wheel
        </Link>
        {state.secretSanta.pending ? <p className="mt-3 text-gold">A spin is waiting for confirmation on the wheel page.</p> : null}
        <h3 className="mt-6 mb-2 font-display text-sm uppercase tracking-widest text-cream/60">History</h3>
        {history.length === 0 ? (
          <p className="text-cream/50">No draws yet.</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {history.map((d) => (
              <li key={d.id} className={`flex justify-between px-3 py-1.5 ${d.status === "confirmed" ? "bg-night/60" : "text-cream/40 line-through"}`}>
                <span>{d.winnerName}</span>
                <span className="text-xs uppercase">{d.status}</span>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <ResetBox
        title="Reset Secret Santa"
        description="Deletes all spins and results. Keeps attendees and who is ticked. Does not touch the tasting."
        action="reset.secretSanta"
        refresh={refresh}
      />
    </div>
  );
}
