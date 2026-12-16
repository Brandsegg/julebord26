"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Button, ConfirmButton, ErrorNote, Tag, buttonClass } from "@/components/ui";
import { MAX_NAME_LENGTH } from "@/lib/names";
import type { AttendeeDTO } from "@/lib/types";
import { Section, inputClass, useAdmin, type TabProps } from "./common";

function AttendeeRow({ a, refresh, started }: { a: AttendeeDTO; refresh: () => Promise<void>; started: boolean }) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(a.name);
  const { busy, error, setError, act } = useAdmin(refresh);

  return (
    <li className="flex flex-col gap-2 bg-night/60 px-3 py-2">
      <div className="flex flex-wrap items-center gap-2">
        {editing ? (
          <form
            className="flex flex-1 flex-wrap gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void act("rename", "attendee.rename", { id: a.id, name }).then((ok) => ok && setEditing(false));
            }}
          >
            <input autoFocus value={name} maxLength={MAX_NAME_LENGTH + 10} onChange={(e) => setName(e.target.value)} className={`${inputClass} max-w-64`} />
            <Button type="submit" size="sm" busy={busy === "rename"}>
              Save
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>
              Cancel
            </Button>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => {
              setName(a.name);
              setEditing(true);
            }}
            className="flex-1 text-left text-lg hover:text-gold"
            title="Rename"
          >
            {a.name}
          </button>
        )}
        {a.claimed ? <Tag tone="pine">📱 linked</Tag> : <Tag tone="dim">no phone</Tag>}
        <label className="flex cursor-pointer items-center gap-1.5 text-sm">
          <input
            type="checkbox"
            checked={a.secretSanta}
            disabled={busy !== null}
            onChange={(e) => void act("santa", "attendee.setSecretSanta", { id: a.id, value: e.target.checked })}
            className="h-5 w-5 accent-[#f2c14e]"
          />
          🎁 Santa
        </label>
        {a.claimed ? (
          <ConfirmButton size="sm" confirmLabel="Unlink phone" busy={busy === "unlink"} onConfirm={() => void act("unlink", "attendee.unlink", { id: a.id })}>
            Unlink
          </ConfirmButton>
        ) : null}
        <ConfirmButton
          size="sm"
          confirmLabel={started ? "Remove + delete their ratings" : "Remove"}
          busy={busy === "remove"}
          onConfirm={() => void act("remove", "attendee.remove", { id: a.id })}
        >
          ✕
        </ConfirmButton>
      </div>
      <ErrorNote onClose={() => setError(null)}>{error}</ErrorNote>
    </li>
  );
}

export function AttendeesTab({ state, refresh }: TabProps) {
  const [name, setName] = useState("");
  const [santa, setSanta] = useState(false);
  const { busy, error, setError, act } = useAdmin(refresh);
  const s = state.session;
  const started = s.tastingStatus !== "setup";

  const add = (e: FormEvent) => {
    e.preventDefault();
    void act("add", "attendee.add", { name, secretSanta: santa }).then((ok) => {
      if (ok) {
        setName("");
        setSanta(false);
      }
    });
  };

  return (
    <div className="flex flex-col gap-6">
      <Section
        title="Registration"
        aside={s.registrationOpen ? <Tag tone="pine">Open</Tag> : <Tag tone="wine">Locked</Tag>}
      >
        <p className="mb-3 text-cream/75">
          {state.attendees.length} attendees · {state.attendees.filter((a) => a.claimed).length} with a phone linked.{" "}
          {s.registrationOpen
            ? "Guests can scan the QR code on the big screen and register themselves."
            : "Guests can no longer register or rename themselves. Add late arrivals below – they can then pick their name on the join page."}
        </p>
        <div className="flex flex-wrap gap-3">
          {s.registrationOpen ? (
            <ConfirmButton variant="wine" confirmLabel="Lock registration" busy={busy === "reg"} onConfirm={() => void act("reg", "registration.set", { open: false })}>
              🔒 Lock registration
            </ConfirmButton>
          ) : (
            <Button variant="pine" disabled={started} busy={busy === "reg"} onClick={() => void act("reg", "registration.set", { open: true })}>
              🔓 Reopen registration
            </Button>
          )}
          <Link href="/tasting/screen" className={buttonClass("ghost")}>
            📺 Show QR on big screen
          </Link>
        </div>
        {started && !s.registrationOpen ? <p className="mt-2 text-sm text-cream/50">Registration can&apos;t reopen after the tasting has started.</p> : null}
      </Section>

      <Section title="Add attendee">
        <form onSubmit={add} className="flex flex-wrap items-center gap-3">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Name" maxLength={MAX_NAME_LENGTH + 10} className={`${inputClass} max-w-72`} />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={santa} onChange={(e) => setSanta(e.target.checked)} className="h-5 w-5 accent-[#f2c14e]" />
            Also in Secret Santa
          </label>
          <Button type="submit" busy={busy === "add"} disabled={!name.trim()}>
            + Add
          </Button>
        </form>
        <div className="mt-3">
          <ErrorNote onClose={() => setError(null)}>{error}</ErrorNote>
        </div>
      </Section>

      <Section title={`Attendees (${state.attendees.length})`}>
        {state.attendees.length === 0 ? (
          <p className="text-cream/60">Nobody yet. Open the big screen so people can scan the QR code, or add them above.</p>
        ) : (
          <ul className="flex flex-col gap-1.5">
            {state.attendees.map((a) => (
              <AttendeeRow key={`${a.id}-${a.name}`} a={a} refresh={refresh} started={started} />
            ))}
          </ul>
        )}
        <p className="mt-3 text-xs text-cream/50">
          Click a name to rename. &quot;Unlink&quot; frees the name so a new phone can claim it (e.g. someone cleared their browser).
        </p>
      </Section>
    </div>
  );
}
