"use client";

import Link from "next/link";
import { AwardsGrid } from "@/components/Awards";
import { Leaderboard } from "@/components/Leaderboard";
import { Button, ConfirmButton, ErrorNote, Tag, buttonClass } from "@/components/ui";
import { play } from "@/lib/client/sound";
import { ResetBox, Section, useAdmin, type TabProps } from "./common";

export function TastingTab({ state, refresh }: TabProps) {
  const { busy, error, setError, act } = useAdmin(refresh);
  const s = state.session;
  const aquavits = state.aquavits;
  const open = aquavits.find((a) => a.roundStatus === "open") ?? null;
  const next = aquavits.find((a) => a.roundStatus === "not_started") ?? null;
  const lastClosed = [...aquavits].filter((a) => a.roundStatus === "closed").sort((a, b) => (b.closedAt ?? "").localeCompare(a.closedAt ?? ""))[0] ?? null;
  const closedCount = aquavits.filter((a) => a.roundStatus === "closed").length;
  const voted = new Set(state.openRound?.votedAttendeeIds ?? []);
  const waiting = state.attendees.filter((a) => !voted.has(a.id));

  const ready = !s.registrationOpen && aquavits.length > 0;

  return (
    <div className="flex flex-col gap-6">
      <Section
        title="Tasting control"
        aside={
          <span className="flex items-center gap-2">
            {s.tastingStatus === "setup" ? <Tag tone="dim">Setup</Tag> : s.tastingStatus === "in_progress" ? <Tag tone="pine">In progress</Tag> : <Tag>Finished</Tag>}
            <Tag tone="dim">
              {closedCount}/{aquavits.length} tasted
            </Tag>
          </span>
        }
      >
        {s.tastingStatus === "setup" ? (
          <div className="flex flex-col gap-4">
            <ul className="flex flex-col gap-1 text-lg">
              <li>{state.attendees.length > 0 ? "✅" : "⬜"} {state.attendees.length} tasters registered</li>
              <li>
                {!s.registrationOpen ? "✅ Registration locked" : "⬜ Lock registration first"}
                {s.registrationOpen ? (
                  <Button size="sm" variant="wine" className="ml-3" busy={busy === "lock"} onClick={() => void act("lock", "registration.set", { open: false })}>
                    🔒 Lock now
                  </Button>
                ) : null}
              </li>
              <li>{aquavits.length > 0 ? "✅" : "⬜"} {aquavits.length} aquavits ready</li>
            </ul>
            <div>
              <Button size="xl" disabled={!ready} busy={busy === "start"} onClick={() => void act("start", "tasting.start")}>
                🥃 Start the tasting
              </Button>
            </div>
            <p className="text-sm text-cream/60">Starting doesn&apos;t open a round yet – you&apos;ll open each aquavit manually.</p>
          </div>
        ) : s.tastingStatus === "in_progress" ? (
          <div className="flex flex-col gap-5">
            {open ? (
              <div className="bg-pine p-4">
                <Tag>Open now · {open.position} of {aquavits.length}</Tag>
                <p className="mt-2 font-display text-3xl uppercase">{open.name}</p>
                <p className="mt-1 text-lg">
                  Votes <strong className="font-display text-gold">{open.ratingCount} / {state.attendees.length}</strong> · average{" "}
                  <strong className="font-display text-gold">{open.average !== null ? open.average.toFixed(2) : "–"}</strong>
                </p>
                {waiting.length ? (
                  <p className="mt-1 text-sm text-cream/75">Waiting for: {waiting.map((a) => a.name).join(", ")}</p>
                ) : (
                  <p className="mt-1 text-sm text-gold">Everyone has voted.</p>
                )}
                <div className="mt-4">
                  <ConfirmButton
                    variant="wine"
                    size="lg"
                    confirmLabel={waiting.length ? `Close anyway (${waiting.length} missing)` : "Close & reveal"}
                    busy={busy === "close"}
                    onConfirm={() => void act("close", "tasting.close", { aquavitId: open.id })}
                  >
                    ⏹ Close round
                  </ConfirmButton>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-3">
                {next ? (
                  <Button
                    size="xl"
                    busy={busy === "open"}
                    onClick={() =>
                      void act("open", "tasting.open", { aquavitId: next.id }).then((ok) => {
                        if (ok) play("bell");
                      })
                    }
                  >
                    ▶ Open #{next.position}: {next.name}
                  </Button>
                ) : (
                  <ConfirmButton
                    variant="gold"
                    size="xl"
                    confirmLabel="Reveal the leaderboard!"
                    busy={busy === "finish"}
                    onConfirm={() => void act("finish", "tasting.finish")}
                  >
                    🏆 Finish & reveal leaderboard
                  </ConfirmButton>
                )}
                {lastClosed ? (
                  <ConfirmButton confirmLabel={`Reopen ${lastClosed.name}`} busy={busy === "reopen"} onConfirm={() => void act("reopen", "tasting.reopen", { aquavitId: lastClosed.id })}>
                    ↺ Undo close of {lastClosed.name}
                  </ConfirmButton>
                ) : null}
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <p className="text-lg">The leaderboard and awards are on the big screen. 🎉</p>
            <div className="flex flex-wrap gap-3">
              <a href="/api/admin/report" className={buttonClass("gold", "lg")}>
                📄 Download PDF report
              </a>
              <ConfirmButton confirmLabel="Back to in-progress" busy={busy === "unfinish"} onConfirm={() => void act("unfinish", "tasting.unfinish")}>
                ↺ Un-finish tasting
              </ConfirmButton>
            </div>
          </div>
        )}
        <div className="mt-4">
          <ErrorNote onClose={() => setError(null)}>{error}</ErrorNote>
        </div>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link href="/tasting/screen" className={buttonClass("ghost", "sm")}>
            📺 Big screen
          </Link>
          <Link href="/tasting/vote" className={buttonClass("ghost", "sm")}>
            📱 Voting page
          </Link>
        </div>
      </Section>

      <Section title="Rounds">
        {aquavits.length === 0 ? (
          <p className="text-cream/60">No aquavits yet – add them on the Aquavits tab.</p>
        ) : (
          <ol className="flex flex-col gap-1.5">
            {aquavits.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center gap-3 bg-night/60 px-3 py-2">
                <span className="w-6 font-display text-gold">{a.position}</span>
                <span className="flex-1 font-display uppercase">{a.name}</span>
                {a.roundStatus === "open" ? <Tag tone="pine">Open</Tag> : a.roundStatus === "closed" ? <Tag tone="wine">Closed</Tag> : <Tag tone="dim">Not started</Tag>}
                <span className="w-36 text-right text-sm text-cream/70">
                  {a.ratingCount ? `${a.average?.toFixed(2)} · ${a.ratingCount} votes` : "no votes"}
                </span>
                {s.tastingStatus === "in_progress" && !open && a.roundStatus === "not_started" && a.id !== next?.id ? (
                  <Button size="sm" variant="ghost" busy={busy === `open-${a.id}`} onClick={() => void act(`open-${a.id}`, "tasting.open", { aquavitId: a.id })}>
                    Open out of order
                  </Button>
                ) : null}
              </li>
            ))}
          </ol>
        )}
      </Section>

      {state.results ? (
        <Section
          title="Results (admin preview)"
          aside={
            <a href="/api/admin/report" className={buttonClass("gold", "sm")}>
              📄 Export PDF
            </a>
          }
        >
          <p className="mb-3 text-sm text-cream/60">
            Only you can see this until the tasting is finished. {state.results.overall.ratingCount} ratings, overall average{" "}
            {state.results.overall.average?.toFixed(2) ?? "–"}.
          </p>
          <Leaderboard entries={state.results.leaderboard} />
          <h3 className="mt-6 mb-3 font-display text-sm uppercase tracking-widest text-cream/60">Statistics & awards</h3>
          <AwardsGrid awards={state.results.awards} />
        </Section>
      ) : null}

      <ResetBox
        title="Reset tasting"
        description="Deletes all ratings and sets every round back to 'not started'. Keeps attendees, aquavits and Secret Santa."
        action="reset.tasting"
        refresh={refresh}
      />
    </div>
  );
}
