"use client";

import { useEffect, useState } from "react";
import { AquavitsTab } from "@/components/admin/AquavitsTab";
import { AttendeesTab } from "@/components/admin/AttendeesTab";
import { SantaTab } from "@/components/admin/SantaTab";
import { SettingsTab } from "@/components/admin/SettingsTab";
import { TastingTab } from "@/components/admin/TastingTab";
import { ErrorNote, Loading, Shell, useAction } from "@/components/ui";
import { api } from "@/lib/client/api";
import { play } from "@/lib/client/sound";
import { useParty } from "@/lib/client/useParty";

const TABS = [
  { id: "tasting", label: "🥃 Smaking" },
  { id: "aquavits", label: "🍾 Akevitter" },
  { id: "attendees", label: "👥 Deltakere" },
  { id: "santa", label: "🎁 Hemmelig nisse" },
  { id: "settings", label: "⚙️ Innstillinger" },
] as const;
type TabId = (typeof TABS)[number]["id"];

function PinPad({ onSuccess }: { onSuccess: () => Promise<void> }) {
  const [pin, setPin] = useState("");
  const { busy, error, setError, run } = useAction();

  const submit = (p: string) =>
    run("login", async () => {
      await api("/api/admin/login", { json: { pin: p } });
      play("fanfare");
      await onSuccess();
    }).then((ok) => {
      if (!ok) setPin("");
    });

  const press = (d: string) => {
    if (busy || pin.length >= 4) return;
    setError(null);
    const next = pin + d;
    setPin(next);
    if (next.length === 4) void submit(next);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) press(e.key);
      else if (e.key === "Backspace") setPin((c) => c.slice(0, -1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <div className="mx-auto flex max-w-sm flex-col items-center gap-6 px-5 pt-6 pb-12">
      <h1 className="text-center font-display text-5xl uppercase leading-none">
        Nissens <span className="text-gold">kontor</span>
      </h1>
      <p className="text-cream/70">Skriv inn PIN-koden på fire siffer.</p>
      <div className={`flex gap-3 ${error ? "animate-shake" : ""}`} aria-live="polite">
        {Array.from({ length: 4 }, (_, i) => (
          <span key={i} className={`flex h-16 w-14 items-center justify-center border-4 font-display text-3xl ${i < pin.length ? "border-gold text-gold" : "border-cream/25"}`}>
            {i < pin.length ? "●" : ""}
          </span>
        ))}
      </div>
      <div className="grid w-full grid-cols-3 gap-2">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
          <button key={d} type="button" onClick={() => press(d)} className="h-16 bg-coal font-display text-3xl hover:bg-ash active:scale-95">
            {d}
          </button>
        ))}
        <button type="button" onClick={() => setPin((c) => c.slice(0, -1))} className="h-16 bg-night font-display text-2xl text-cream/60 hover:bg-ash" aria-label="Slett">
          ⌫
        </button>
        <button type="button" onClick={() => press("0")} className="h-16 bg-coal font-display text-3xl hover:bg-ash active:scale-95">
          0
        </button>
        <span className="flex h-16 items-center justify-center text-2xl">{busy ? <span className="animate-spin">✻</span> : "🎅"}</span>
      </div>
      <ErrorNote>{error}</ErrorNote>
    </div>
  );
}

export default function AdminPage() {
  const { state, live, error, refresh } = useParty();
  // Initial tab from ?tab=… (the tabs only render after state has loaded on the client).
  const [tab, setTab] = useState<TabId>(() => {
    if (typeof window === "undefined") return "tasting";
    const t = new URLSearchParams(window.location.search).get("tab");
    return TABS.find((x) => x.id === t)?.id ?? "tasting";
  });

  if (!state) {
    return <Shell live={live}>{error ? <div className="mx-auto max-w-xl p-6"><ErrorNote>{error}</ErrorNote></div> : <Loading />}</Shell>;
  }

  if (!state.isAdmin) {
    return (
      <Shell live={live}>
        <PinPad onSuccess={refresh} />
      </Shell>
    );
  }

  const props = { state, refresh };

  return (
    <Shell live={live} title="Admin" snow={false}>
      <div className="mx-auto max-w-5xl px-4 pb-16 md:px-8">
        <nav className="sticky top-0 z-20 -mx-4 mb-6 flex gap-1 overflow-x-auto bg-night/95 px-4 py-2 md:mx-0 md:px-0">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTab(t.id);
                history.replaceState(null, "", `/admin?tab=${t.id}`);
              }}
              className={`shrink-0 px-4 py-2.5 font-display text-sm uppercase tracking-wide ${tab === t.id ? "bg-gold text-night" : "bg-coal text-cream hover:bg-ash"}`}
            >
              {t.label}
            </button>
          ))}
        </nav>
        {error ? (
          <div className="mb-4">
            <ErrorNote>{error}</ErrorNote>
          </div>
        ) : null}
        {tab === "tasting" ? <TastingTab {...props} /> : null}
        {tab === "aquavits" ? <AquavitsTab {...props} /> : null}
        {tab === "attendees" ? <AttendeesTab {...props} /> : null}
        {tab === "santa" ? <SantaTab {...props} /> : null}
        {tab === "settings" ? <SettingsTab {...props} /> : null}
      </div>
    </Shell>
  );
}
