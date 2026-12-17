"use client";

import { useState } from "react";
import { MuteButton } from "@/components/MuteButton";
import { Button, ErrorNote, useAction } from "@/components/ui";
import { api } from "@/lib/client/api";
import { play } from "@/lib/client/sound";
import { ResetBox, Section, inputClass, useAdmin, type TabProps } from "./common";

const SOUNDS = [
  ["fanfare", "fanfare"],
  ["bell", "bjelle"],
  ["ding", "pling"],
  ["drumroll", "trommevirvel"],
  ["tick", "tikk"],
  ["stop", "stopp"],
  ["pop", "pop"],
  ["reveal", "avsløring"],
] as const;

export function SettingsTab({ state, refresh }: TabProps) {
  const s = state.session;
  const [name, setName] = useState(s.name);
  const [date, setDate] = useState(s.eventDate ?? "");
  const { busy, error, setError, act } = useAdmin(refresh);
  const logout = useAction();

  return (
    <div className="flex flex-col gap-6">
      <Section title="Arrangement">
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            void act("event", "settings.update", { name, eventDate: date || null });
          }}
        >
          <label className="flex flex-col gap-1 text-sm">
            Navn
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} className={`${inputClass} w-72`} />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            Dato (til PDF-en)
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={`${inputClass} w-48 [color-scheme:dark]`} />
          </label>
          <Button type="submit" busy={busy === "event"}>
            Lagre
          </Button>
        </form>
      </Section>

      <Section title="Lyd">
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <Button
              variant={s.soundEnabled ? "wine" : "pine"}
              busy={busy === "sound"}
              onClick={() => void act("sound", "settings.update", { soundEnabled: !s.soundEnabled })}
            >
              {s.soundEnabled ? "Slå av lyden for alle" : "Slå på lyden for alle"}
            </Button>
            <span className="text-cream/70">For hele festen: {s.soundEnabled ? "på" : "av"}</span>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <MuteButton />
            <span className="text-sm text-cream/60">Gjelder bare denne enheten. Nettleseren må få ett trykk eller klikk før den kan spille av lyd.</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {SOUNDS.map(([n, label]) => (
              <Button key={n} size="sm" variant="ghost" onClick={() => play(n)}>
                ▶ {label}
              </Button>
            ))}
          </div>
        </div>
      </Section>

      <ErrorNote onClose={() => setError(null)}>{error}</ErrorNote>

      <Section title="Nullstilling">
        <div className="grid gap-4 lg:grid-cols-3">
          <ResetBox
            title="Nullstill smakingen"
            description="Sletter alle karakterer og setter alle runder tilbake til «ikke startet». Deltakere, akevitter og Secret Santa blir værende."
            action="reset.tasting"
            refresh={refresh}
          />
          <ResetBox
            title="Nullstill Secret Santa"
            description="Sletter alle spinn og resultater. Deltakerne og avkrysningene blir værende. Smakingen påvirkes ikke."
            action="reset.secretSanta"
            refresh={refresh}
          />
          <ResetBox
            title="Nullstill alt"
            description="Sletter ALLE deltakere, akevitter, karakterer og Secret Santa-resultater, og åpner påmeldingen igjen. Navn og dato på arrangementet blir værende."
            action="reset.all"
            refresh={refresh}
          />
        </div>
      </Section>

      <div>
        <Button
          variant="ghost"
          busy={logout.busy === "out"}
          onClick={() =>
            void logout.run("out", async () => {
              await api("/api/admin/login", { method: "DELETE" });
              await refresh();
            })
          }
        >
          Logg ut
        </Button>
        <ErrorNote>{logout.error}</ErrorNote>
      </div>
    </div>
  );
}
