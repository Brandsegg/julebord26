"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button, ConfirmButton, ErrorNote, Loading, Shell, buttonClass, useAction } from "@/components/ui";
import { api } from "@/lib/client/api";
import { getDeviceId } from "@/lib/client/device";
import { play } from "@/lib/client/sound";
import { useMe } from "@/lib/client/useMe";
import { useParty } from "@/lib/client/useParty";
import { MAX_NAME_LENGTH, normalizeName, validateName } from "@/lib/names";

type Attendee = { id: string; name: string };

export default function JoinPage() {
  const router = useRouter();
  const { state, live, error: loadError } = useParty();
  const { me, setMe, error: meError } = useMe(state?.session.version);
  const { busy, error, setError, run } = useAction();
  const [name, setName] = useState("");
  const [renaming, setRenaming] = useState(false);

  if (!state || !me) {
    const err = loadError ?? meError;
    return <Shell live={live} back={{ href: "/tasting", label: "Tasting" }}>{err ? <div className="mx-auto max-w-xl p-6"><ErrorNote>{err}</ErrorNote></div> : <Loading />}</Shell>;
  }

  const open = state.session.registrationOpen;
  const attendee = me.attendee;
  const unclaimed = state.attendees.filter((a) => !a.claimed);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const clean = normalizeName(name);
    const invalid = validateName(clean);
    if (invalid) {
      setError(invalid);
      return;
    }
    void run("register", async () => {
      const res = await api<{ attendee: Attendee }>("/api/tasting/register", { json: { deviceId: getDeviceId(), name: clean } });
      setMe({ ...me, attendee: res.attendee });
      play("ding");
      if (renaming) setRenaming(false);
      else router.push("/tasting/vote");
    });
  };

  const claim = (a: Attendee) =>
    run(`claim-${a.id}`, async () => {
      const res = await api<{ attendee: Attendee }>("/api/tasting/claim", { json: { deviceId: getDeviceId(), attendeeId: a.id } });
      setMe({ ...me, attendee: res.attendee });
      play("ding");
      router.push("/tasting/vote");
    });

  return (
    <Shell live={live} back={{ href: "/tasting", label: "Tasting" }}>
      <div className="mx-auto flex max-w-lg flex-col gap-6 px-5 pt-4 pb-16">
        {attendee && !renaming ? (
          <>
            <div className="animate-pop-in bg-holly p-6">
              <p className="font-display text-sm uppercase tracking-widest text-gold">You&apos;re in!</p>
              <p className="mt-1 font-display text-5xl uppercase leading-none wrap-break-word">{attendee.name}</p>
            </div>
            <Link href="/tasting/vote" className={buttonClass("gold", "xl")}>
              Go to voting →
            </Link>
            {open ? (
              <Button
                variant="ghost"
                onClick={() => {
                  setName(attendee.name);
                  setRenaming(true);
                  setError(null);
                }}
              >
                ✏️ Change my name
              </Button>
            ) : (
              <p className="text-sm text-cream/60">Registration is locked, so names are final. (The admin can still fix typos.)</p>
            )}
          </>
        ) : open ? (
          <form onSubmit={submit} className="flex flex-col gap-4">
            <h1 className="font-display text-[clamp(2.4rem,10vw,3.5rem)] uppercase leading-none">
              {renaming ? "New name?" : <>Who are <span className="text-gold">you?</span></>}
            </h1>
            <p className="text-cream/70">
              {renaming ? "Pick something your friends will recognise." : "Just your name – no account, no password. This phone remembers you."}
            </p>
            <input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={MAX_NAME_LENGTH + 10}
              autoComplete="given-name"
              enterKeyHint="go"
              placeholder="Your name"
              className="w-full border-4 border-gold bg-night px-4 py-4 text-3xl text-cream placeholder:text-cream/30 focus:outline-none"
            />
            <ErrorNote onClose={() => setError(null)}>{error}</ErrorNote>
            <Button type="submit" size="xl" busy={busy === "register"} disabled={!name.trim()}>
              {renaming ? "Save name" : "Join the tasting 🥃"}
            </Button>
            {renaming ? (
              <Button variant="ghost" onClick={() => setRenaming(false)}>
                Cancel
              </Button>
            ) : null}
            {!renaming && !attendee && unclaimed.length ? (
              <div className="mt-6 border-t-2 border-cream/15 pt-4">
                <p className="mb-2 text-sm text-cream/60">Already added by the admin? Tap your name instead:</p>
                <div className="flex flex-wrap gap-2">
                  {unclaimed.map((a) => (
                    <ConfirmButton key={a.id} size="sm" confirmLabel={`Yes, I'm ${a.name}`} busy={busy === `claim-${a.id}`} onConfirm={() => void claim(a)}>
                      {a.name}
                    </ConfirmButton>
                  ))}
                </div>
              </div>
            ) : null}
          </form>
        ) : (
          <div className="flex flex-col gap-4">
            <h1 className="font-display text-5xl uppercase leading-none">
              Registration is <span className="text-candy">closed</span>
            </h1>
            {unclaimed.length ? (
              <>
                <p className="text-cream/75">Were you added by the admin? Tap your name to link it to this phone.</p>
                <ul className="flex flex-col gap-2">
                  {unclaimed.map((a) => (
                    <li key={a.id}>
                      <ConfirmButton
                        variant="gold"
                        size="lg"
                        confirmLabel={`Yes, I'm ${a.name}`}
                        busy={busy === `claim-${a.id}`}
                        onConfirm={() => void claim(a)}
                      >
                        I&apos;m {a.name}
                      </ConfirmButton>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="text-cream/75">Arrived late or switched phones? Ask the admin to add you – then come back to this page.</p>
            )}
            <ErrorNote onClose={() => setError(null)}>{error}</ErrorNote>
          </div>
        )}
      </div>
    </Shell>
  );
}
