-- ════════════════════════════════════════════════════════════════════════════
-- Christmas Party 2026 – initial schema
--
-- Access model (deliberately simple):
--   • The browser (anon / publishable key) can SELECT `party_sessions` only.
--     That table carries no secrets; it exists so Supabase Realtime can tell
--     every screen "something changed – refetch". Its `version` column is bumped
--     by triggers whenever any party data changes.
--   • Everything else (attendees, ratings, draws, …) is read and written only by
--     the Next.js server using the service-role key. RLS is enabled everywhere
--     and no anon/authenticated policies exist on those tables.
--   • Multi-step / race-sensitive operations are plpgsql functions, executable
--     by service_role only.
-- ════════════════════════════════════════════════════════════════════════════

-- ─── Tables ─────────────────────────────────────────────────────────────────

create table public.party_sessions (
  id                uuid primary key default gen_random_uuid(),
  slug              text not null unique,
  name              text not null default 'Christmas Party 2026'
                      check (char_length(name) between 1 and 80),
  event_date        date,
  registration_open boolean not null default true,
  tasting_status    text not null default 'setup'
                      check (tasting_status in ('setup', 'in_progress', 'finished')),
  sound_enabled     boolean not null default true,
  version           bigint not null default 0,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

comment on table public.party_sessions is
  'One row per party. Public (read-only) so Realtime can broadcast change signals.';

-- Master attendee list. Everyone attending tastes aquavit; `secret_santa`
-- marks the subset that takes part in the Secret Santa draw.
create table public.attendees (
  id           uuid primary key default gen_random_uuid(),
  session_id   uuid not null references public.party_sessions (id) on delete cascade,
  name         text not null check (char_length(name) between 1 and 40 and name = btrim(name)),
  -- Case/whitespace-insensitive key used to reject duplicate names (also under concurrency).
  name_key     text generated always as (lower(regexp_replace(btrim(name), '\s+', ' ', 'g'))) stored,
  secret_santa boolean not null default false,
  -- Anonymous per-device identity (random id kept in the phone's localStorage).
  -- NULL = added by admin and not yet claimed by a phone.
  device_id    text check (device_id is null or char_length(device_id) between 16 and 100),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint attendees_name_unique   unique (session_id, name_key),
  constraint attendees_device_unique unique (session_id, device_id)
);

-- One aquavit = one tasting round. The round lifecycle lives on the row.
create table public.aquavits (
  id            uuid primary key default gen_random_uuid(),
  session_id    uuid not null references public.party_sessions (id) on delete cascade,
  name          text not null check (char_length(btrim(name)) between 1 and 80),
  description   text check (description is null or char_length(description) <= 500),
  image_url     text check (image_url is null or char_length(image_url) <= 1000),
  display_order integer not null default 0,
  round_status  text not null default 'not_started'
                  check (round_status in ('not_started', 'open', 'closed')),
  opened_at     timestamptz,
  closed_at     timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index aquavits_session_order_idx on public.aquavits (session_id, display_order, created_at);
-- At most one open round per session – enforced by the database, not just the UI.
create unique index aquavits_one_open_round on public.aquavits (session_id) where round_status = 'open';

create table public.ratings (
  id          uuid primary key default gen_random_uuid(),
  session_id  uuid not null references public.party_sessions (id) on delete cascade,
  aquavit_id  uuid not null references public.aquavits (id) on delete cascade,
  attendee_id uuid not null references public.attendees (id) on delete cascade,
  score       smallint not null check (score between 1 and 10),
  comment     text check (comment is null or char_length(comment) <= 500),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint ratings_one_per_attendee unique (aquavit_id, attendee_id)
);

create index ratings_session_idx on public.ratings (session_id);
create index ratings_attendee_idx on public.ratings (attendee_id);

-- Secret Santa "who draws the first present" roulette results.
--   pending   – wheel has been spun, waiting for the admin to confirm
--   confirmed – finalised result
--   discarded – admin threw the result away (kept for transparency)
create table public.secret_santa_draws (
  id                 uuid primary key default gen_random_uuid(),
  session_id         uuid not null references public.party_sessions (id) on delete cascade,
  status             text not null default 'pending'
                       check (status in ('pending', 'confirmed', 'discarded')),
  winner_attendee_id uuid references public.attendees (id) on delete set null,
  winner_name        text not null,
  -- Snapshot of the wheel ([{id, name}] in wheel order) so every screen animates identically.
  candidates         jsonb not null check (jsonb_typeof(candidates) = 'array'),
  winner_index       integer not null check (winner_index >= 0),
  landing_offset     real not null default 0.5 check (landing_offset > 0 and landing_offset < 1),
  extra_turns        integer not null default 6 check (extra_turns between 0 and 50),
  spin_duration_ms   integer not null default 8000 check (spin_duration_ms between 0 and 60000),
  spin_started_at    timestamptz not null default now(),
  decided_at         timestamptz,
  created_at         timestamptz not null default now()
);

create index secret_santa_draws_session_idx on public.secret_santa_draws (session_id, created_at desc);
-- Only one unconfirmed spin at a time: protects against double clicks and two admins.
create unique index secret_santa_one_pending on public.secret_santa_draws (session_id) where status = 'pending';

-- Failed/successful PIN attempts, used for simple brute-force throttling.
create table public.admin_login_attempts (
  id           bigint generated always as identity primary key,
  ip           text not null,
  success      boolean not null,
  attempted_at timestamptz not null default now()
);

create index admin_login_attempts_time_idx on public.admin_login_attempts (attempted_at desc);
create index admin_login_attempts_ip_idx on public.admin_login_attempts (ip, attempted_at desc);

-- ─── Triggers ───────────────────────────────────────────────────────────────

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger party_sessions_updated_at before update on public.party_sessions
  for each row execute function public.set_updated_at();
create trigger attendees_updated_at before update on public.attendees
  for each row execute function public.set_updated_at();
create trigger aquavits_updated_at before update on public.aquavits
  for each row execute function public.set_updated_at();
create trigger ratings_updated_at before update on public.ratings
  for each row execute function public.set_updated_at();

-- Bump party_sessions.version whenever party data changes, which makes Realtime
-- push an UPDATE event for the session row to every connected screen.
-- Bulk operations (resets) set `app.skip_bump` and bump once at the end.
create or replace function public.bump_session_version()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_session uuid;
begin
  if coalesce(current_setting('app.skip_bump', true), '') = 'on' then
    return null;
  end if;

  if tg_op = 'DELETE' then
    v_session := old.session_id;
  else
    v_session := new.session_id;
  end if;

  update public.party_sessions set version = version + 1 where id = v_session;
  return null;
end;
$$;

create trigger attendees_bump after insert or update or delete on public.attendees
  for each row execute function public.bump_session_version();
create trigger aquavits_bump after insert or update or delete on public.aquavits
  for each row execute function public.bump_session_version();
create trigger ratings_bump after insert or update or delete on public.ratings
  for each row execute function public.bump_session_version();
create trigger secret_santa_draws_bump after insert or update or delete on public.secret_santa_draws
  for each row execute function public.bump_session_version();

-- ─── Functions (service_role only) ──────────────────────────────────────────
-- Errors are raised with stable, upper-case codes that the API maps to
-- friendly messages (see src/lib/errors.ts).

-- Register a phone, or rename the attendee already linked to this phone.
create or replace function public.register_attendee(p_session_id uuid, p_device_id text, p_name text)
returns public.attendees
language plpgsql
set search_path = public
as $$
declare
  v_open boolean;
  v_row  public.attendees;
begin
  -- Serialise against lock/unlock and other registrations.
  select registration_open into v_open
    from public.party_sessions where id = p_session_id for no key update;
  if not found then
    raise exception 'SESSION_NOT_FOUND';
  end if;

  select * into v_row from public.attendees
   where session_id = p_session_id and device_id = p_device_id;

  if found then
    if v_row.name = p_name then
      return v_row; -- idempotent repeat
    end if;
    if not v_open then
      raise exception 'REGISTRATION_CLOSED';
    end if;
    update public.attendees set name = p_name where id = v_row.id returning * into v_row;
    return v_row;
  end if;

  if not v_open then
    raise exception 'REGISTRATION_CLOSED';
  end if;

  insert into public.attendees (session_id, name, device_id)
  values (p_session_id, p_name, p_device_id)
  returning * into v_row;
  return v_row;
end;
$$;

-- Link a phone to an attendee the admin added manually (late arrivals,
-- people who cleared their browser, etc.).
create or replace function public.claim_attendee(p_session_id uuid, p_device_id text, p_attendee_id uuid)
returns public.attendees
language plpgsql
set search_path = public
as $$
declare
  v_row public.attendees;
begin
  perform 1 from public.party_sessions where id = p_session_id for no key update;
  if not found then
    raise exception 'SESSION_NOT_FOUND';
  end if;

  select * into v_row from public.attendees
   where session_id = p_session_id and device_id = p_device_id;
  if found then
    if v_row.id = p_attendee_id then
      return v_row;
    end if;
    raise exception 'DEVICE_ALREADY_REGISTERED';
  end if;

  update public.attendees set device_id = p_device_id
   where id = p_attendee_id and session_id = p_session_id and device_id is null
  returning * into v_row;
  if not found then
    raise exception 'ATTENDEE_NOT_AVAILABLE';
  end if;
  return v_row;
end;
$$;

-- Insert or update the caller's rating – only while that aquavit's round is open.
create or replace function public.submit_rating(
  p_session_id uuid,
  p_device_id  text,
  p_aquavit_id uuid,
  p_score      integer,
  p_comment    text
)
returns public.ratings
language plpgsql
set search_path = public
as $$
declare
  v_attendee uuid;
  v_status   text;
  v_row      public.ratings;
begin
  if p_score is null or p_score < 1 or p_score > 10 then
    raise exception 'INVALID_SCORE';
  end if;

  select id into v_attendee from public.attendees
   where session_id = p_session_id and device_id = p_device_id;
  if v_attendee is null then
    raise exception 'NOT_REGISTERED';
  end if;

  -- Share lock: closing the round waits for in-flight submissions and vice versa.
  select round_status into v_status from public.aquavits
   where id = p_aquavit_id and session_id = p_session_id
   for share;
  if v_status is null then
    raise exception 'AQUAVIT_NOT_FOUND';
  end if;
  if v_status <> 'open' then
    raise exception 'ROUND_NOT_OPEN';
  end if;

  insert into public.ratings (session_id, aquavit_id, attendee_id, score, comment)
  values (p_session_id, p_aquavit_id, v_attendee, p_score, nullif(btrim(coalesce(p_comment, '')), ''))
  on conflict (aquavit_id, attendee_id)
  do update set score = excluded.score, comment = excluded.comment
  returning * into v_row;
  return v_row;
end;
$$;

-- Open a round. With p_aquavit_id null, opens the next not-started aquavit in display order.
create or replace function public.open_round(p_session_id uuid, p_aquavit_id uuid default null)
returns public.aquavits
language plpgsql
set search_path = public
as $$
declare
  v_status text;
  v_target uuid := p_aquavit_id;
  v_row    public.aquavits;
begin
  select tasting_status into v_status
    from public.party_sessions where id = p_session_id for no key update;
  if not found then
    raise exception 'SESSION_NOT_FOUND';
  end if;
  if v_status <> 'in_progress' then
    raise exception 'TASTING_NOT_IN_PROGRESS';
  end if;
  if exists (select 1 from public.aquavits where session_id = p_session_id and round_status = 'open') then
    raise exception 'ROUND_ALREADY_OPEN';
  end if;

  if v_target is null then
    select id into v_target from public.aquavits
     where session_id = p_session_id and round_status = 'not_started'
     order by display_order, created_at
     limit 1;
    if v_target is null then
      raise exception 'NO_ROUNDS_LEFT';
    end if;
  end if;

  update public.aquavits
     set round_status = 'open', opened_at = now(), closed_at = null
   where id = v_target and session_id = p_session_id and round_status = 'not_started'
  returning * into v_row;
  if not found then
    raise exception 'ROUND_NOT_AVAILABLE';
  end if;
  return v_row;
end;
$$;

-- Undo an accidental close.
create or replace function public.reopen_round(p_session_id uuid, p_aquavit_id uuid)
returns public.aquavits
language plpgsql
set search_path = public
as $$
declare
  v_status text;
  v_row    public.aquavits;
begin
  select tasting_status into v_status
    from public.party_sessions where id = p_session_id for no key update;
  if not found then
    raise exception 'SESSION_NOT_FOUND';
  end if;
  if v_status <> 'in_progress' then
    raise exception 'TASTING_NOT_IN_PROGRESS';
  end if;
  if exists (select 1 from public.aquavits where session_id = p_session_id and round_status = 'open') then
    raise exception 'ROUND_ALREADY_OPEN';
  end if;

  update public.aquavits
     set round_status = 'open', closed_at = null
   where id = p_aquavit_id and session_id = p_session_id and round_status = 'closed'
  returning * into v_row;
  if not found then
    raise exception 'ROUND_NOT_AVAILABLE';
  end if;
  return v_row;
end;
$$;

-- Tasting reset: ratings and round states. Keeps attendees, aquavits and Secret Santa.
create or replace function public.reset_tasting(p_session_id uuid)
returns void
language plpgsql
set search_path = public
as $$
begin
  perform set_config('app.skip_bump', 'on', true);
  delete from public.ratings where session_id = p_session_id;
  update public.aquavits
     set round_status = 'not_started', opened_at = null, closed_at = null
   where session_id = p_session_id;
  perform set_config('app.skip_bump', 'off', true);
  update public.party_sessions
     set tasting_status = 'setup', version = version + 1
   where id = p_session_id;
end;
$$;

-- Secret Santa reset: all draws. Keeps attendees and their eligibility flags.
create or replace function public.reset_secret_santa(p_session_id uuid)
returns void
language plpgsql
set search_path = public
as $$
begin
  perform set_config('app.skip_bump', 'on', true);
  delete from public.secret_santa_draws where session_id = p_session_id;
  perform set_config('app.skip_bump', 'off', true);
  update public.party_sessions set version = version + 1 where id = p_session_id;
end;
$$;

-- Full reset: everything except the session row itself (name/date/sound kept).
create or replace function public.reset_session(p_session_id uuid)
returns void
language plpgsql
set search_path = public
as $$
begin
  perform set_config('app.skip_bump', 'on', true);
  delete from public.secret_santa_draws where session_id = p_session_id;
  delete from public.ratings where session_id = p_session_id;
  delete from public.aquavits where session_id = p_session_id;
  delete from public.attendees where session_id = p_session_id;
  perform set_config('app.skip_bump', 'off', true);
  update public.party_sessions
     set registration_open = true, tasting_status = 'setup', version = version + 1
   where id = p_session_id;
end;
$$;

-- ─── Privileges & RLS ───────────────────────────────────────────────────────

alter table public.party_sessions       enable row level security;
alter table public.attendees            enable row level security;
alter table public.aquavits             enable row level security;
alter table public.ratings              enable row level security;
alter table public.secret_santa_draws   enable row level security;
alter table public.admin_login_attempts enable row level security;

revoke all on table
  public.party_sessions, public.attendees, public.aquavits, public.ratings,
  public.secret_santa_draws, public.admin_login_attempts
  from anon, authenticated;

grant select on table public.party_sessions to anon, authenticated;
create policy "Party sessions are public (read-only)"
  on public.party_sessions for select to anon, authenticated using (true);

grant all on table
  public.party_sessions, public.attendees, public.aquavits, public.ratings,
  public.secret_santa_draws, public.admin_login_attempts
  to service_role;
grant usage, select on all sequences in schema public to service_role;

do $$
declare
  fn text;
begin
  foreach fn in array array[
    'public.set_updated_at()',
    'public.bump_session_version()',
    'public.register_attendee(uuid, text, text)',
    'public.claim_attendee(uuid, text, uuid)',
    'public.submit_rating(uuid, text, uuid, integer, text)',
    'public.open_round(uuid, uuid)',
    'public.reopen_round(uuid, uuid)',
    'public.reset_tasting(uuid)',
    'public.reset_secret_santa(uuid)',
    'public.reset_session(uuid)'
  ] loop
    execute format('revoke all on function %s from public, anon, authenticated', fn);
    execute format('grant execute on function %s to service_role', fn);
  end loop;
end;
$$;

-- ─── Realtime ───────────────────────────────────────────────────────────────

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
        where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'party_sessions'
     ) then
    alter publication supabase_realtime add table public.party_sessions;
  end if;
end;
$$;

-- ─── Storage bucket for aquavit photos ──────────────────────────────────────
-- Public read (URLs are unguessable UUID paths); uploads happen server-side
-- with the service-role key, so no storage policies are needed.

do $$
begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('aquavit-images', 'aquavit-images', true, 5242880,
            array['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
    on conflict (id) do nothing;
  end if;
end;
$$;

-- ─── Default session ────────────────────────────────────────────────────────

insert into public.party_sessions (slug, name)
values ('christmas-2026', 'Christmas Party 2026')
on conflict (slug) do nothing;
