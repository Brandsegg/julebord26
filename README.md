# 🎄 Christmas Party 2026

A small party web app for ~10–15 people with two separate activities:

- **🎁 Secret Santa:** a big animated roulette wheel that picks who draws the first present.
- **🥃 Aquavit tasting:** guests scan a QR code, score each aquavit 1–10 on their phone, and the TV shows live averages, comments, a final leaderboard and (funny) statistics. Exports a PDF report.

**Live:** https://julebord26-nine.vercel.app · Admin: `/admin` · TV: `/tasting/screen`

Stack: **Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · Supabase (Postgres + Realtime + Storage) · Vercel**.

---

## Routes

| Route | What it's for |
| --- | --- |
| `/` | Main menu |
| `/secret-santa` | The wheel. Admin controls (spin / confirm / discard) appear when logged in |
| `/tasting` | Tasting hub: QR code, join/vote buttons, list of tasters |
| `/tasting/join` | Phone registration (name only), rename, or claim a name the admin added |
| `/tasting/vote` | Phone voting: 1–10 + optional comment |
| `/tasting/screen` | Big-screen/TV mode: QR → live round → round results → final leaderboard & awards |
| `/admin` | PIN-protected admin dashboard |

---

## Running the party (runbook)

**Before guests arrive**
1. Open `/admin` and log in with the PIN.
2. **Aquavits** tab: under **Fra Vinmonopolet**, click **+ Legg til** for this year's aquavits (Gullmunn, Gilde, Meir). They come with a photo and a full fact sheet from Vinmonopolet. Others can be added by hand (name, optional description and photo). Use ↑/↓ to set the tasting order.
3. **Settings** tab: set the event date (used in the PDF). Use the ▶ buttons to test the sounds.
4. Open `/tasting/screen` on the TV (laptop with HDMI is easiest) and **click once anywhere** so the browser allows sound.

**Registration**
5. Guests scan the QR code on the TV and enter their name. Names show up live.
6. Late arrivals: **Attendees** tab → add the name. They open `/tasting/join` and tap their name to link their phone.
7. **Lock registration** (Attendees or Tasting tab).

**Tasting**
8. **Tasting** tab → **Start the tasting** → **Open #1**. Phones show the aquavit and its fact sheet. For aquavits with a fact sheet, the TV first shows a full-screen presentation (bottle, alcohol, price, colour, nose, taste, cask, ingredients). After 90 seconds, or once everyone has voted, it switches to the live average and votes x/y. The **Presentasjon / Live** buttons on the TV switch by hand.
9. **Close round** when everyone has voted. Comments and the score distribution appear on the TV. Closed by mistake? Use **Undo close**.
10. **Open #2**… repeat. Nothing advances automatically.
11. After the last round, **Finish & reveal leaderboard**. The TV runs the reveal, then cycles between the leaderboard and the awards.
12. **Download PDF report** (Tasting tab).

**Secret Santa** (any time)
- **Secret Santa** tab: tick the participants (only attendees can be ticked).
- Open `/secret-santa` on the TV while logged in as admin. **Spin!**, then **Confirm** (or **Discard & respin**).

**Something went wrong?**
- A phone shows the wrong person, or someone cleared their browser: Attendees tab → **Unlink**. They can then reclaim their name on `/tasting/join`.
- The TV looks stuck: it refreshes itself (Realtime plus polling), but reloading the page is always safe.
- Resets (Settings tab, type `NULLSTILL`): **tasting**, **Secret Santa** and **everything** are independent.

---

## Local development

Requirements: Node 20+ (tested with 24), npm, and Docker if you want a local Supabase.

```bash
npm install
cp .env.example .env.local        # then fill in the values (see below)
npm run dev                       # http://localhost:3000
```

To test with phones on the same Wi-Fi, open the app on the laptop via its LAN address (e.g. `http://192.168.1.20:3000`) so the QR code points somewhere phones can reach. Or set `NEXT_PUBLIC_SITE_URL`.

### Option A: local Supabase (Docker)

```bash
npx supabase start                # starts Postgres, Realtime, Storage…; applies supabase/migrations
npx supabase status               # prints API URL, anon key and service_role key for .env.local
```

Use `API URL` → `NEXT_PUBLIC_SUPABASE_URL`, `Publishable key` → `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `service_role key` → `SUPABASE_SERVICE_ROLE_KEY`.
`npx supabase db reset` re-creates the local database from the migrations.

### Option B: the hosted Supabase project

See [Supabase setup](#supabase-setup) and put the hosted keys in `.env.local`.

---

## Environment variables

| Variable | Where | Description |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | browser + server | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | browser | Public **publishable** key `sb_publishable_…` (the legacy name `NEXT_PUBLIC_SUPABASE_ANON_KEY` also works). Only used for Realtime change signals; it can read nothing except `party_sessions` |
| `SUPABASE_SERVICE_ROLE_KEY` | **server only** | **service_role** key (or new **secret** key `sb_secret_…`). Never expose it, never prefix with `NEXT_PUBLIC_` |
| `ADMIN_PIN` | server only | Exactly 4 digits |
| `ADMIN_SESSION_SECRET` | server only | Long random string used to sign the admin cookie (`openssl rand -hex 32`) |
| `NEXT_PUBLIC_SITE_URL` | browser | Public URL used in QR codes, e.g. `https://julebord26.vercel.app`. Falls back to the current browser origin |
| `PARTY_SESSION_SLUG` | server only | Optional. Which session row to use (default `christmas-2026`). Handy for a separate test session |

`.env.example` lists them all. Real values go in `.env.local` (git-ignored) and in Vercel. **Never commit secrets.**

---

## Supabase setup

Use the existing Supabase project for this app (don't create a new one).

1. Dashboard → **Project Settings → API**: copy the project URL, the anon/publishable key and the service_role/secret key.
2. Apply the migrations (creates tables, functions, RLS, the Realtime publication entry and the `aquavit-images` storage bucket):

   ```bash
   npx supabase login
   npx supabase link --project-ref <your-project-ref>
   npx supabase db push
   ```

   No CLI? Paste `supabase/migrations/*.sql` into the dashboard **SQL editor** in filename order and run them. You don't need to create any tables by hand.
3. Check: **Database → Publications → supabase_realtime** should include `party_sessions`, and **Storage** should have a public bucket `aquavit-images`.

New schema changes go in a new file in `supabase/migrations/` (never edit an applied migration). Then run `npx supabase db push` again.

---

## Deploying to Vercel

1. Import the GitHub repository in Vercel (framework preset: Next.js; defaults are fine).
2. **Settings → Environment Variables** (Production, and Preview if you use it): add every variable from the table above. Set `NEXT_PUBLIC_SITE_URL` to the production URL.
3. Deploy. Every push to `main` redeploys.
4. Optional: put the Vercel function region close to your Supabase region (**Settings → Functions**).
5. Smoke test on the deployed URL: open `/tasting/screen`, scan the QR code with a phone, register, and check the name appears on the screen.

> Preview deployments may be behind Vercel Authentication, which phones won't get past. Use the production URL on party night.

---

## Testing

```bash
npm run typecheck     # TypeScript
npm run lint          # ESLint
npm test              # unit tests (stats, wheel maths, names, PDF text, admin token)
npm run build         # production build
```

Database integration tests (duplicate names under concurrency, one open round, closed rounds rejecting votes, deadlock-free close during a vote burst, independent resets, RLS) run when `TEST_DATABASE_URL` is set:

```bash
npx supabase start
TEST_DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:54322/postgres npm test
```

---

## How it works (short version)

- **Data access:** the browser never touches tables directly. Pages call this app's API routes (`/api/...`), which use the service-role key on the server. RLS is enabled on every table, and the public key can only `SELECT` the harmless `party_sessions` row.
- **Realtime:** triggers bump `party_sessions.version` on every change. Each screen subscribes to that row via Supabase Realtime and refetches `/api/state`. It also refetches on reconnect, on tab focus, and on a polling timer, so a dropped connection heals itself.
- **Identity:** each phone gets a random id in `localStorage` (no accounts or passwords). The admin can add or unlink people.
- **Integrity in the database:** unique names (case and spacing ignored), one rating per person per aquavit, at most one open round, at most one unconfirmed spin, and votes accepted only while their round is open. These are all enforced by constraints and SQL functions, not just the UI.
- **Admin:** the 4-digit PIN is checked server-side, with a signed httpOnly cookie valid for 14 h. There are 5 wrong attempts per IP (25 globally) per 10 minutes.

Design decisions and their reasoning are in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).
