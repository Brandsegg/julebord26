"use client";

import { useState, type ReactNode } from "react";
import { Button, ErrorNote, useAction } from "@/components/ui";
import { adminAction } from "@/lib/client/api";
import { play } from "@/lib/client/sound";
import type { PartyState } from "@/lib/types";

export interface TabProps {
  state: PartyState;
  refresh: () => Promise<void>;
}

export function Section({ title, children, aside }: { title: ReactNode; children: ReactNode; aside?: ReactNode }) {
  return (
    <section className="border-t-4 border-gold/70 bg-coal/80 p-4 md:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-xl uppercase tracking-wide text-gold">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

export const inputClass =
  "w-full border-2 border-cream/25 bg-night px-3 py-2 text-base text-cream placeholder:text-cream/30 focus:border-gold focus:outline-none";

/** useAction + "call admin action then refresh" in one. */
export function useAdmin(refresh: () => Promise<void>) {
  const a = useAction();
  const act = (key: string, action: string, params: Record<string, unknown> = {}) =>
    a.run(key, async () => {
      await adminAction(action, params);
      await refresh();
    });
  return { ...a, act };
}

/** Destructive reset guarded by typing NULLSTILL (the server checks the word too). */
export function ResetBox({ title, description, action, refresh }: { title: string; description: string; action: string; refresh: () => Promise<void> }) {
  const [word, setWord] = useState("");
  const { busy, error, setError, act } = useAdmin(refresh);
  return (
    <div className="flex flex-col gap-3 border-2 border-candy/50 p-4">
      <h3 className="font-display text-lg uppercase text-candy">{title}</h3>
      <p className="text-sm text-cream/75">{description}</p>
      <div className="flex flex-wrap gap-2">
        <input
          value={word}
          onChange={(e) => setWord(e.target.value)}
          placeholder="Skriv NULLSTILL for å bekrefte"
          className={`${inputClass} max-w-56`}
          autoComplete="off"
          aria-label={`Skriv NULLSTILL for å bekrefte: ${title}`}
        />
        <Button
          variant="danger"
          disabled={word.trim().toUpperCase() !== "NULLSTILL"}
          busy={busy === "reset"}
          onClick={() =>
            act("reset", action, { confirm: "NULLSTILL" }).then((ok) => {
              if (ok) {
                setWord("");
                play("drumroll");
              }
            })
          }
        >
          {title}
        </Button>
      </div>
      <ErrorNote onClose={() => setError(null)}>{error}</ErrorNote>
    </div>
  );
}
