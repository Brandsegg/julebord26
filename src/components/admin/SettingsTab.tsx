"use client";

import { useState } from "react";
import { MuteButton } from "@/components/MuteButton";
import { Button, ErrorNote, useAction } from "@/components/ui";
import { api } from "@/lib/client/api";
import { play } from "@/lib/client/sound";
import { ResetBox, Section, inputClass, useAdmin, type TabProps } from "./common";

const SOUNDS = ["fanfare", "bell", "ding", "drumroll", "tick", "stop", "pop", "reveal"] as const;

export function SettingsTab({ state, refresh }: TabProps) {
  const s = state.session;
  const [name, setName] = useState(s.name);
  const [date, setDate] = useState(s.eventDate ?? "");
  const { busy, error, setError, act } = useAdmin(refresh);
  const logout = useAction();

  return (
    <div className="flex flex-col gap-6">
      <Section title="Event">
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            void act("event", "settings.update", { name, eventDate: date || null });
          }}
        >
          <label className="flex flex-col gap-1 text-sm">
            Name
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} className={`${inputClass} w-72`} />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            Date (for the PDF)
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={`${inputClass} w-48 [color-scheme:dark]`} />
          </label>
          <Button type="submit" busy={busy === "event"}>
            Save
          </Button>
        </form>
      </Section>

      <Section title="Sound">
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <Button
              variant={s.soundEnabled ? "wine" : "pine"}
              busy={busy === "sound"}
              onClick={() => void act("sound", "settings.update", { soundEnabled: !s.soundEnabled })}
            >
              {s.soundEnabled ? "🔇 Mute sound for everyone" : "🔊 Unmute sound for everyone"}
            </Button>
            <span className="text-cream/70">Party-wide: {s.soundEnabled ? "on" : "off"}</span>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <MuteButton />
            <span className="text-sm text-cream/60">This device only. Browsers need one tap/click before sound can play.</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {SOUNDS.map((n) => (
              <Button key={n} size="sm" variant="ghost" onClick={() => play(n)}>
                ▶ {n}
              </Button>
            ))}
          </div>
        </div>
      </Section>

      <ErrorNote onClose={() => setError(null)}>{error}</ErrorNote>

      <Section title="Danger zone">
        <div className="grid gap-4 lg:grid-cols-3">
          <ResetBox
            title="Reset tasting"
            description="Deletes all ratings; every round back to 'not started'. Keeps attendees, aquavits and Secret Santa."
            action="reset.tasting"
            refresh={refresh}
          />
          <ResetBox
            title="Reset Secret Santa"
            description="Deletes all spins and results. Keeps attendees and their Secret Santa ticks. Tasting untouched."
            action="reset.secretSanta"
            refresh={refresh}
          />
          <ResetBox
            title="Reset everything"
            description="Deletes ALL attendees, aquavits, ratings and Secret Santa results, and reopens registration. Event name/date kept."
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
          Log out
        </Button>
        <ErrorNote>{logout.error}</ErrorNote>
      </div>
    </div>
  );
}
