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
              Lagre
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>
              Avbryt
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
            title="Endre navn"
          >
            {a.name}
          </button>
        )}
        {a.claimed ? <Tag tone="pine">📱 koblet til</Tag> : <Tag tone="dim">ingen mobil</Tag>}
        <label className="flex cursor-pointer items-center gap-1.5 text-sm">
          <input
            type="checkbox"
            checked={a.secretSanta}
            disabled={busy !== null}
            onChange={(e) => void act("santa", "attendee.setSecretSanta", { id: a.id, value: e.target.checked })}
            className="h-5 w-5 accent-[#f2c14e]"
          />
          🎁 Nisse
        </label>
        {a.claimed ? (
          <ConfirmButton size="sm" confirmLabel="Koble fra mobilen" busy={busy === "unlink"} onConfirm={() => void act("unlink", "attendee.unlink", { id: a.id })}>
            Koble fra
          </ConfirmButton>
        ) : null}
        <ConfirmButton
          size="sm"
          confirmLabel={started ? "Fjern og slett karakterene" : "Fjern"}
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
        title="Påmelding"
        aside={s.registrationOpen ? <Tag tone="pine">Åpen</Tag> : <Tag tone="wine">Låst</Tag>}
      >
        <p className="mb-3 text-cream/75">
          {state.attendees.length} deltakere · {state.attendees.filter((a) => a.claimed).length} med mobil koblet til.{" "}
          {s.registrationOpen
            ? "Gjestene kan skanne QR-koden på storskjermen og melde seg på selv."
            : "Gjestene kan ikke lenger melde seg på eller endre navn. Legg til de som kommer sent nedenfor, så kan de velge navnet sitt på påmeldingssiden."}
        </p>
        <div className="flex flex-wrap gap-3">
          {s.registrationOpen ? (
            <ConfirmButton variant="wine" confirmLabel="Lås påmeldingen" busy={busy === "reg"} onConfirm={() => void act("reg", "registration.set", { open: false })}>
              🔒 Lås påmeldingen
            </ConfirmButton>
          ) : (
            <Button variant="pine" disabled={started} busy={busy === "reg"} onClick={() => void act("reg", "registration.set", { open: true })}>
              🔓 Åpne påmeldingen igjen
            </Button>
          )}
          <Link href="/tasting/screen" className={buttonClass("ghost")}>
            📺 Vis QR-koden på storskjermen
          </Link>
        </div>
        {started && !s.registrationOpen ? <p className="mt-2 text-sm text-cream/50">Påmeldingen kan ikke åpnes igjen etter at smakingen har startet.</p> : null}
      </Section>

      <Section title="Legg til deltaker">
        <form onSubmit={add} className="flex flex-wrap items-center gap-3">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Navn" maxLength={MAX_NAME_LENGTH + 10} className={`${inputClass} max-w-72`} />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={santa} onChange={(e) => setSanta(e.target.checked)} className="h-5 w-5 accent-[#f2c14e]" />
            Også med i hemmelig nisse
          </label>
          <Button type="submit" busy={busy === "add"} disabled={!name.trim()}>
            + Legg til
          </Button>
        </form>
        <div className="mt-3">
          <ErrorNote onClose={() => setError(null)}>{error}</ErrorNote>
        </div>
      </Section>

      <Section title={`Deltakere (${state.attendees.length})`}>
        {state.attendees.length === 0 ? (
          <p className="text-cream/60">Ingen ennå. Åpne storskjermen så folk kan skanne QR-koden, eller legg dem til over.</p>
        ) : (
          <ul className="flex flex-col gap-1.5">
            {state.attendees.map((a) => (
              <AttendeeRow key={`${a.id}-${a.name}`} a={a} refresh={refresh} started={started} />
            ))}
          </ul>
        )}
        <p className="mt-3 text-xs text-cream/50">
          Klikk på et navn for å endre det. «Koble fra» frigjør navnet, så en ny mobil kan ta det (for eksempel hvis noen har tømt nettleseren).
        </p>
      </Section>
    </div>
  );
}
