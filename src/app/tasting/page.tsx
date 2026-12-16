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
    <Shell live={live} title="Aquavit tasting">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 pb-12 md:grid-cols-[1.2fr_0.8fr] md:px-10">
        <section>
          <span className="inline-block rotate-[-2deg] bg-holly px-3 py-1 font-display text-sm uppercase tracking-widest">Skål! 🥃</span>
          <h1 className="mt-4 font-display text-[clamp(2.8rem,8vw,6rem)] uppercase leading-[0.9]">
            The great <span className="text-gold">aquavit</span> tasting
          </h1>
          <p className="mt-4 max-w-lg text-lg text-cream/75">
            Everyone scores every aquavit from 1 (paint thinner) to 10 (liquid Christmas) on their own phone. Live averages on the big
            screen, comments revealed after each round, glory at the end.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            {registered ? (
              <Link href="/tasting/vote" className={buttonClass("gold", "xl")}>
                {open ? `🗳️ Vote now` : "📱 My voting page"}
              </Link>
            ) : (
              <Link href="/tasting/join" className={buttonClass("gold", "xl")}>
                📱 Join on this phone
              </Link>
            )}
            <Link href="/tasting/screen" className={buttonClass("ghost", "lg")}>
              📺 Big-screen mode
            </Link>
          </div>
          {registered ? (
            <p className="mt-3 text-cream/70">
              You&apos;re in as <strong className="text-gold">{me?.attendee?.name}</strong>.
            </p>
          ) : null}

          <div className="mt-10">
            <h2 className="mb-2 font-display text-sm uppercase tracking-widest text-cream/60">
              Tasters ({state.attendees.length}) {state.session.registrationOpen ? <Tag tone="pine">Registration open</Tag> : <Tag tone="wine">Locked</Tag>}
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {state.attendees.length === 0 ? <span className="text-cream/50">Nobody yet – be the first!</span> : null}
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
            <p className="font-display text-2xl uppercase text-gold">Scan to join</p>
            <QrCode url={joinUrl} className="w-full max-w-72" />
            {isLocalUrl(joinUrl) ? (
              <p className="text-center text-sm text-candy">
                This QR points to localhost, which phones can&apos;t reach. Open the app via its network/production URL or set
                NEXT_PUBLIC_SITE_URL.
              </p>
            ) : null}
          </aside>
        ) : (
          <aside className="self-start bg-coal p-6 text-cream/75">
            <p className="font-display text-xl uppercase text-gold">Registration is closed</p>
            <p className="mt-2">
              Arrived late? Ask the admin to add you, then open{" "}
              <Link href="/tasting/join" className="text-gold underline">
                the join page
              </Link>{" "}
              and pick your name.
            </p>
          </aside>
        )}
      </div>
    </Shell>
  );
}
