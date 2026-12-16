"use client";

import Link from "next/link";
import { QrCode, isLocalUrl, useAbsoluteUrl } from "@/components/QrCode";
import { ErrorNote, Loading, Shell, Tag, buttonClass } from "@/components/ui";
import { useMe } from "@/lib/client/useMe";
import { useParty } from "@/lib/client/useParty";

export default function TastingHub() {
  const { state, live, error } = useParty();
  const { me } = useMe(state?.session.version);
  const joinUrl = useAbsoluteUrl("/tasting/join");

  if (!state) {
    return <Shell live={live}>{error ? <div className="mx-auto max-w-xl p-6"><ErrorNote>{error}</ErrorNote></div> : <Loading />}</Shell>;
  }

  const registered = !!me?.attendee;
  const open = state.aquavits.find((a) => a.roundStatus === "open");

  return (
    <Shell live={live} title="Akevittsmaking">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 pb-12 md:grid-cols-[1.2fr_0.8fr] md:px-10">
        <section>
          <span className="inline-block rotate-[-2deg] bg-holly px-3 py-1 font-display text-sm uppercase tracking-widest">Skål! 🥃</span>
          <h1 className="mt-4 font-display text-[clamp(2.8rem,8vw,6rem)] uppercase leading-[0.9]">
            Den store <span className="text-gold">akevitt</span>&shy;smakingen
          </h1>
          <p className="mt-4 max-w-lg text-lg text-cream/75">
            Alle gir hver akevitt en karakter fra 1 (malingstynner) til 10 (flytende jul) på sin egen mobil. Snittet vises live på
            storskjermen, kommentarene kommer etter hver runde, og til slutt kåres vinneren.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            {registered ? (
              <Link href="/tasting/vote" className={buttonClass("gold", "xl")}>
                {open ? "🗳️ Stem nå" : "📱 Min stemmeside"}
              </Link>
            ) : (
              <Link href="/tasting/join" className={buttonClass("gold", "xl")}>
                📱 Bli med fra denne mobilen
              </Link>
            )}
            <Link href="/tasting/screen" className={buttonClass("ghost", "lg")}>
              📺 Storskjerm
            </Link>
          </div>
          {registered ? (
            <p className="mt-3 text-cream/70">
              Du er med som <strong className="text-gold">{me?.attendee?.name}</strong>.
            </p>
          ) : null}

          <div className="mt-10">
            <h2 className="mb-2 font-display text-sm uppercase tracking-widest text-cream/60">
              Smakere ({state.attendees.length}) {state.session.registrationOpen ? <Tag tone="pine">Påmeldingen er åpen</Tag> : <Tag tone="wine">Stengt</Tag>}
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {state.attendees.length === 0 ? <span className="text-cream/50">Ingen ennå. Bli den første!</span> : null}
              {state.attendees.map((a) => (
                <span key={a.id} className="animate-pop-in bg-coal px-2 py-1 text-sm">
                  {a.name}
                </span>
              ))}
            </div>
          </div>
        </section>

        {state.session.registrationOpen ? (
          <aside className="flex flex-col items-center gap-3 self-start bg-coal p-6">
            <p className="font-display text-2xl uppercase text-gold">Skann for å bli med</p>
            <QrCode url={joinUrl} className="w-full max-w-72" />
            {isLocalUrl(joinUrl) ? (
              <p className="text-center text-sm text-candy">
                Denne QR-koden peker til localhost, og den når ikke mobilene. Åpne appen via den offentlige adressen, eller sett
                NEXT_PUBLIC_SITE_URL.
              </p>
            ) : null}
          </aside>
        ) : (
          <aside className="self-start bg-coal p-6 text-cream/75">
            <p className="font-display text-xl uppercase text-gold">Påmeldingen er stengt</p>
            <p className="mt-2">
              Kom du sent? Be admin om å legge deg til, og åpne så{" "}
              <Link href="/tasting/join" className="text-gold underline">
                påmeldingssiden
              </Link>{" "}
              og velg navnet ditt.
            </p>
          </aside>
        )}
      </div>
    </Shell>
  );
}
