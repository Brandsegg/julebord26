# Architecture & decisions

This is a party app for about 15 people. The goal is to be **boringly reliable** on the night, not clever.

## Layout

```
supabase/migrations/         SQL schema, functions, RLS, realtime, storage bucket
src/app/                     Next.js pages (all client components) + API routes
  api/state                  GET full public party state (one call renders any screen)
  api/tasting/{me,register,claim,rate}   phone endpoints (identified by device id)
  api/admin                  POST { action, ...params } – every admin mutation
  api/admin/{login,upload,report}
src/lib/                     shared logic (stats, wheel maths, names, types, limits)
src/lib/server/              server-only: Supabase service client, state builder, PDF, admin auth
src/lib/client/              browser-only: useParty (realtime), useMe, sounds, device id
src/components/              UI pieces (wheel, leaderboard, awards, QR, admin tabs)
tests/db/                    integration tests against a real Postgres
```

## Data model

| Table | Purpose |
| --- | --- |
| `party_sessions` | One row per party (`slug`). Registration lock, tasting status, sound switch, and a `version` counter. Publicly readable. |
| `attendees` | **Master list.** Everyone tastes; `secret_santa` flags the Secret Santa subset. `name_key` (generated, lower-cased, whitespace-collapsed) is unique per session. `device_id` links a phone. |
| `aquavits` | One row = one aquavit = one round (`round_status` not_started/open/closed, `display_order`). Partial unique index: max one `open` per session. |
| `ratings` | `unique (aquavit_id, attendee_id)`, score 1–10 and an optional comment. |
| `secret_santa_draws` | Spins: `pending` → `confirmed` / `discarded`. Stores the wheel snapshot (`candidates`), winner index, landing offset, turns, duration and start time, so every screen animates the same spin. Partial unique index: max one `pending`. |
| `admin_login_attempts` | For PIN throttling. |

The suggested `tasting_rounds` and `admin_settings` tables were folded into `aquavits` and `party_sessions`. Each aquavit has exactly one round, so a separate table would only add joins.

## Decisions (where the brief was open)

- **The browser reads through our API, not PostgREST.** That keeps individual scores private while a round is open and hides device ids. It also means one RLS policy instead of many. The public key gets `SELECT` on `party_sessions` only, which exists to carry Realtime signals.
- **Realtime = "something changed, refetch".** Every data change bumps `party_sessions.version` (via triggers), and screens subscribe to that row's updates. Refetching `/api/state` is simpler and more robust than patching local state from row events. Bulk resets bump once.
- **Race-sensitive operations are SQL functions** (`register_attendee`, `claim_attendee`, `submit_rating`, `open_round`, `reopen_round`, the resets). A rating submission takes a `FOR SHARE` lock on its aquavit row before the version bump touches the session row. Closing a round locks the same aquavit row first, so it waits for in-flight votes instead of racing them. Opening or reopening a round only ever updates aquavits whose round isn't open, which no vote can be holding. The result is no lock cycles; the "close during a vote burst" test covers this.
- **Late arrivals:** the admin adds the name, and the guest taps "I'm …" on `/tasting/join` to link their phone. Only names without a linked phone can be claimed. The admin can **unlink** a phone (lost phone, cleared browser).
- **Registration:** guests can rename themselves only while registration is open. Registration can't reopen after the tasting has started, because the brief requires it to be closed before tasting.
- **Rounds:** opened and closed manually. **Undo close** reopens the most recently closed round, in case of an accidental close. Aquavits can be removed only before their round has opened. They can be added, edited and reordered any time before the tasting is finished.
- **Aquavit fact sheets** live in code (`src/lib/aquavit-catalog.ts`, bottle photos in `public/aquavits/`), not in the database. An aquavit is linked to an entry when all of the entry's match words appear in its name. `toPartyState` attaches the facts and falls back to the catalog photo, so the screens never match names themselves. This keeps the schema unchanged. Adding next year's aquavits is a code change, which is fine for a once-a-year party. The TV presentation is timed from `opened_at` on the server clock, so a reload lands on the same view.
- **Comments** are shown (with name and score) only after a round closes. Live averages and the vote count are shown while it's open, and the TV lists who is "still sipping" (names only).
- **The final leaderboard** is public only when the tasting is finished. The admin sees a preview at any time. Ties share a rank (`1, 2=, 2=, 4`), and vote counts are always shown.
- **Statistics** (`src/lib/stats.ts`) are only shown with enough data. The thresholds are in `STAT_RULES`.
  - *Most popular / worst-rated:* highest/lowest average among aquavits with ≥ 2 ratings. Needs ≥ 2 such aquavits, and they must not all be equal.
  - *Most controversial aquavit:* highest standard deviation, ≥ 3 ratings.
  - *Most generous / harshest:* average of (your score − the **rest of the room's** average for the same aquavit). This is fairer than comparing to the global average when people skip rounds. Needs ≥ 3 raters, ≥ 2 comparable ratings each, and |bias| ≥ 0.2.
  - *Biggest disagreement:* the **pair of raters** with the largest mean absolute difference over ≥ 2 shared aquavits. This keeps it distinct from "most controversial aquavit".
  - Extra awards: *Taste twins* (closest pair), *The fence-sitter* (smallest spread of own scores) and *Chatterbox* (most comments).
  - Ties list every winner.
- **Secret Santa:** the server picks the winner with `crypto.randomInt` and shuffles the wheel order. Every screen animates from the stored start time, so a refresh mid-spin picks up where it was. The admin must confirm. Discarded spins stay in the history, struck through. The app never assigns gift recipients.
- **Sounds** are synthesised with the Web Audio API (no audio files). They play only after the first user gesture, and are switched by both an admin party-wide toggle and a per-device mute.
- **PDF** is generated server-side with `pdf-lib` from the database, not from frontend state. Standard fonts can't draw emoji, so those are stripped.
- **Admin auth:** a stateless HMAC-signed cookie, keyed with `ADMIN_SESSION_SECRET` + PIN (changing the PIN logs everyone out). Mutations must be JSON or multipart, which blocks plain cross-site form posts. The cookie is SameSite=Lax.
- **Images** go to a public Storage bucket under unguessable UUID paths. They are compressed in the browser (max 1400 px JPEG) before upload, to stay under Vercel's request size limit.
