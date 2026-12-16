"use client";

import { useRef, useState, type FormEvent } from "react";
import { BottleCard } from "@/components/AquavitInfo";
import { Button, ConfirmButton, ErrorNote, Tag } from "@/components/ui";
import { AQUAVIT_CATALOG } from "@/lib/aquavit-catalog";
import { ApiError } from "@/lib/client/api";
import { dec } from "@/lib/format";
import { MAX_AQUAVIT_NAME, MAX_DESCRIPTION, MAX_IMAGE_BYTES } from "@/lib/limits";
import type { AquavitDTO } from "@/lib/types";
import { Section, inputClass, useAdmin, type TabProps } from "./common";

/** Shrink photos client-side so uploads are fast and stay under Vercel's body limit. */
async function compressImage(file: File): Promise<Blob> {
  if (file.type === "image/gif") return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1400 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/jpeg", 0.85));
    return blob ?? file;
  } catch {
    return file;
  }
}

async function uploadImage(file: File): Promise<string> {
  const blob = await compressImage(file);
  if (blob.size > MAX_IMAGE_BYTES) throw new ApiError("Bildet er for stort, selv etter at det er gjort mindre (maks 5 MB).", 413);
  const form = new FormData();
  form.append("file", blob, blob.type === "image/jpeg" ? "photo.jpg" : file.name);
  let res: Response;
  try {
    res = await fetch("/api/admin/upload", { method: "POST", body: form });
  } catch {
    throw new ApiError("Opplastingen feilet. Sjekk nettforbindelsen.", 0);
  }
  const body = (await res.json().catch(() => null)) as { url?: string; error?: string } | null;
  if (!res.ok || !body?.url) throw new ApiError(body?.error ?? "Opplastingen feilet.", res.status);
  return body.url;
}

type FormValues = {
  name: string;
  description: string;
  imageUrl: string;
};

function AquavitForm({
  initial,
  submitLabel,
  onSubmit,
  onCancel,
  busy,
}: {
  initial: FormValues;
  submitLabel: string;
  onSubmit: (v: FormValues) => Promise<boolean>;
  onCancel?: () => void;
  busy: boolean;
}) {
  const [v, setV] = useState(initial);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (await onSubmit(v)) setV(initial);
  };

  return (
    <form onSubmit={submit} className="grid gap-3 md:grid-cols-[1fr_auto]">
      <div className="flex flex-col gap-3">
        <input value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} placeholder="Navn, for eksempel Linie Aquavit" maxLength={MAX_AQUAVIT_NAME} className={inputClass} />
        <textarea
          value={v.description}
          onChange={(e) => setV({ ...v, description: e.target.value })}
          placeholder="Beskrivelse (valgfritt): opprinnelse, fat, smaksnotater…"
          maxLength={MAX_DESCRIPTION}
          rows={2}
          className={inputClass}
        />
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              setUploading(true);
              setUploadError(null);
              try {
                const url = await uploadImage(file);
                setV((cur) => ({ ...cur, imageUrl: url }));
              } catch (err) {
                setUploadError(err instanceof Error ? err.message : "Opplastingen feilet.");
              } finally {
                setUploading(false);
              }
            }}
          />
          <Button size="sm" variant="ghost" busy={uploading} onClick={() => fileRef.current?.click()}>
            📷 {v.imageUrl ? "Bytt bilde" : "Legg til bilde"}
          </Button>
          <input
            value={v.imageUrl}
            onChange={(e) => setV({ ...v, imageUrl: e.target.value })}
            placeholder="…eller lim inn en bildeadresse"
            className={`${inputClass} max-w-80 flex-1 text-sm`}
          />
          {v.imageUrl ? (
            <Button size="sm" variant="ghost" onClick={() => setV({ ...v, imageUrl: "" })}>
              Fjern bilde
            </Button>
          ) : null}
        </div>
        {uploadError ? <ErrorNote onClose={() => setUploadError(null)}>{uploadError}</ErrorNote> : null}
        <div className="flex gap-2">
          <Button type="submit" busy={busy} disabled={!v.name.trim() || uploading}>
            {submitLabel}
          </Button>
          {onCancel ? (
            <Button variant="ghost" onClick={onCancel}>
              Avbryt
            </Button>
          ) : null}
        </div>
      </div>
      {v.imageUrl ? <img src={v.imageUrl} alt="" className="h-36 w-36 bg-night object-contain" /> : null}
    </form>
  );
}

function AquavitRow({
  aquavit,
  index,
  count,
  ids,
  refresh,
}: {
  aquavit: AquavitDTO;
  index: number;
  count: number;
  ids: string[];
  refresh: () => Promise<void>;
}) {
  const [editing, setEditing] = useState(false);
  const { busy, error, setError, act } = useAdmin(refresh);

  const move = (dir: -1 | 1) => {
    const next = [...ids];
    const j = index + dir;
    [next[index], next[j]] = [next[j], next[index]];
    void act("move", "aquavit.reorder", { ids: next });
  };

  const status =
    aquavit.roundStatus === "open" ? <Tag tone="pine">Åpen nå</Tag> : aquavit.roundStatus === "closed" ? <Tag tone="wine">Smakt</Tag> : <Tag tone="dim">Ikke startet</Tag>;

  return (
    <li className="bg-night/60 p-3">
      {editing ? (
        <AquavitForm
          initial={{ name: aquavit.name, description: aquavit.description ?? "", imageUrl: aquavit.imageUrl ?? "" }}
          submitLabel="Lagre"
          busy={busy === "save"}
          onCancel={() => setEditing(false)}
          onSubmit={async (v) => {
            const ok = await act("save", "aquavit.update", { id: aquavit.id, ...v });
            if (ok) setEditing(false);
            return false;
          }}
        />
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <span className="w-8 font-display text-2xl text-gold">{index + 1}</span>
          {aquavit.imageUrl ? <img src={aquavit.imageUrl} alt="" className="h-12 w-12 bg-coal object-contain" /> : <span className="text-3xl">🍾</span>}
          <div className="min-w-0 flex-1">
            <p className="font-display text-lg uppercase">{aquavit.name}</p>
            {aquavit.description ? <p className="truncate text-sm text-cream/60">{aquavit.description}</p> : null}
          </div>
          {aquavit.facts ? (
            <a href={aquavit.facts.url} target="_blank" rel="noreferrer" title="Navnet er koblet til et faktaark fra Vinmonopolet">
              <Tag tone="gold">Faktaark ✓</Tag>
            </a>
          ) : null}
          {status}
          {aquavit.ratingCount ? (
            <span className="text-sm text-cream/70">
              {aquavit.average !== null ? dec(aquavit.average, 2) : "–"} · {aquavit.ratingCount} {aquavit.ratingCount === 1 ? "stemme" : "stemmer"}
            </span>
          ) : null}
          <div className="flex gap-1">
            <Button size="sm" variant="ghost" disabled={index === 0} busy={busy === "move"} onClick={() => move(-1)} aria-label="Flytt opp">
              ↑
            </Button>
            <Button size="sm" variant="ghost" disabled={index === count - 1} onClick={() => move(1)} aria-label="Flytt ned">
              ↓
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setEditing(true)}>
              Rediger
            </Button>
            {aquavit.roundStatus === "not_started" ? (
              <ConfirmButton size="sm" confirmLabel="Fjern" busy={busy === "remove"} onConfirm={() => void act("remove", "aquavit.remove", { id: aquavit.id })}>
                ✕
              </ConfirmButton>
            ) : null}
          </div>
        </div>
      )}
      <ErrorNote onClose={() => setError(null)}>{error}</ErrorNote>
    </li>
  );
}

export function AquavitsTab({ state, refresh }: TabProps) {
  const { busy, error, setError, act } = useAdmin(refresh);
  const ids = state.aquavits.map((a) => a.id);
  const finished = state.session.tastingStatus === "finished";

  const linked = new Set(state.aquavits.map((a) => a.facts?.key));

  return (
    <div className="flex flex-col gap-6">
      {!finished ? (
        <Section title="Fra Vinmonopolet">
          <p className="mb-3 text-sm text-cream/60">
            Årets akevitter med faktaark: bilde, alkohol, pris, lukt, smak, lagring og mer. Det vises som en presentasjon på storskjermen og på mobilene når runden åpnes.
          </p>
          <ul className="grid gap-2 md:grid-cols-3">
            {AQUAVIT_CATALOG.map((c) => (
              <li key={c.key} className="flex items-center gap-3 bg-night/60 p-3">
                <BottleCard src={c.image} blend className="h-20 w-10 shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="font-display uppercase leading-tight">{c.name}</p>
                  <p className="text-xs text-cream/60">
                    {dec(c.abv, 0)} % · {c.volumeCl} cl · {dec(c.priceNok, 2)} kr
                  </p>
                </div>
                {linked.has(c.key) ? (
                  <Tag tone="pine">Lagt til</Tag>
                ) : (
                  <Button size="sm" busy={busy === `catalog-${c.key}`} onClick={() => void act(`catalog-${c.key}`, "aquavit.add", { name: c.name, description: "", imageUrl: "" })}>
                    + Legg til
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </Section>
      ) : null}

      {!finished ? (
        <Section title="Legg til akevitt">
          <AquavitForm
            initial={{ name: "", description: "", imageUrl: "" }}
            submitLabel="+ Legg til akevitt"
            busy={busy === "add"}
            onSubmit={(v) => act("add", "aquavit.add", v)}
          />
          <div className="mt-3">
            <ErrorNote onClose={() => setError(null)}>{error}</ErrorNote>
          </div>
        </Section>
      ) : null}

      <Section title={`Rekkefølge (${state.aquavits.length})`}>
        {state.aquavits.length === 0 ? (
          <p className="text-cream/60">Ingen akevitter ennå. Legg dem til over. De smakes i den rekkefølgen de står her.</p>
        ) : (
          <ol className="flex flex-col gap-2">
            {state.aquavits.map((a, i) => (
              <AquavitRow key={a.id} aquavit={a} index={i} count={state.aquavits.length} ids={ids} refresh={refresh} />
            ))}
          </ol>
        )}
        <p className="mt-3 text-xs text-cream/50">En akevitt kan bare fjernes før runden dens er åpnet. Navn og bilder kan du rette når som helst.</p>
      </Section>
    </div>
  );
}
