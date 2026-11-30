-- =====================================================================
-- Army Universe · Scope 1 · Foundation
-- Profiles, Stardust engine, levels, unlocks, badges, check-ins,
-- activity feed, categories, shared publishing status, admin log.
-- See docs/PRD.md §4.8, §5.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Shared types
-- ---------------------------------------------------------------------
create type public.user_role as enum ('member', 'admin');

-- Shared publishing lifecycle (PRD §4.8). Used by Scopes 2–4.
create type public.content_status as enum
  ('draft', 'scheduled', 'live', 'paused', 'closed', 'archived');

-- ---------------------------------------------------------------------
-- Community settings (single row)
-- ---------------------------------------------------------------------
create table public.community_settings (
  id smallint primary key default 1 check (id = 1),
  timezone text not null default 'Africa/Lagos',
  colour_of_week text not null default 'lavender',
  -- Stardust reward values (PRD §5.6). Editable without a deploy.
  rewards jsonb not null default jsonb_build_object(
    'checkin', 5,
    'vote_poll', 2,
    'vote_song_wars_round', 2,
    'trivia_complete', 3,
    'trivia_correct', 2,
    'profile_complete', 15,
    'streak_3', 3,
    'streak_7', 5
  ),
  updated_at timestamptz not null default now()
);
insert into public.community_settings (id) values (1);

-- The community "day" used for check-ins, trivia and streaks.
create function public.community_day(ts timestamptz default now())
returns date
language sql stable
set search_path = ''
as $$
  select (ts at time zone coalesce(
    (select timezone from public.community_settings where id = 1),
    'Africa/Lagos'))::date
$$;

-- ---------------------------------------------------------------------
-- Levels (PRD §5.6)
-- ---------------------------------------------------------------------
create table public.levels (
  level smallint primary key,
  slug text not null unique,
  name text not null,
  emoji text not null,
  min_stardust integer not null unique,
  unlock_summary text not null
);
insert into public.levels (level, slug, name, emoji, min_stardust, unlock_summary) values
  (1, 'new-army',        'New ARMY',        '🌱', 0,   'Default profile'),
  (2, 'rising-army',     'Rising ARMY',     '⭐', 50,  'Profile badge'),
  (3, 'purple-heart',    'Purple Heart',    '💜', 150, 'Exclusive lightstick colour'),
  (4, 'army-star',       'ARMY Star',       '🌟', 300, 'Special profile frame'),
  (5, 'cosmic-army',     'Cosmic ARMY',     '🪐', 500, 'Exclusive lightstick effect'),
  (6, 'universe-legend', 'Universe Legend', '✨', 800, 'Legendary profile badge and animation');

-- ---------------------------------------------------------------------
-- Profiles (public ARMY ID). Email lives only in auth.users.
-- ---------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  army_no integer generated always as identity unique,
  nickname text not null check (nickname ~ '^[A-Za-z0-9_]{3,20}$'),
  planet text not null default 'lilac-moon'
    check (planet in ('lilac-moon', 'stardust', 'nebula', 'comet', 'moonbeam', 'galaxy')),
  bias text check (bias in ('rm', 'jin', 'suga', 'j-hope', 'jimin', 'v', 'jung-kook')),
  wrecker text check (wrecker in ('rm', 'jin', 'suga', 'j-hope', 'jimin', 'v', 'jung-kook')),
  role public.user_role not null default 'member',
  lifetime_stardust integer not null default 0 check (lifetime_stardust >= 0),
  level smallint not null default 1 references public.levels (level),
  level_seen smallint not null default 1,
  profile_completed_at timestamptz,
  created_at timestamptz not null default now(),
  constraint bias_differs_from_wrecker check (bias is null or wrecker is null or bias <> wrecker)
);
create unique index profiles_nickname_lower_key on public.profiles (lower(nickname));

-- Photocard + lightstick cosmetics (studio is built in Scope 5).
create table public.photocard_settings (
  member_id uuid primary key references public.profiles (id) on delete cascade,
  orb text not null default 'lavender',
  charm text not null default 'heart',
  effect text,
  frame text,
  holo boolean not null default true,
  stickers text[] not null default array['tape', 'heart', 'word'],
  saved_at timestamptz,
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Unlockables (orbs, charms, effects, frames, level badges)
-- ---------------------------------------------------------------------
create table public.unlockables (
  slug text primary key,
  kind text not null check (kind in ('orb', 'charm', 'effect', 'frame', 'badge')),
  name text not null,
  source text not null check (source in ('default', 'level', 'streak', 'achievement')),
  required_level smallint references public.levels (level),
  unlock_hint text,
  sort_order smallint not null default 0,
  check ((source = 'level') = (required_level is not null))
);
insert into public.unlockables (slug, kind, name, source, required_level, unlock_hint, sort_order) values
  ('orb-lavender',          'orb',    'Lavender',              'default', null, null, 1),
  ('orb-rose',              'orb',    'Soft rose',             'default', null, null, 2),
  ('orb-blue',              'orb',    'Electric blue',         'default', null, null, 3),
  ('orb-ivory',             'orb',    'Warm ivory',            'default', null, null, 4),
  ('orb-white',             'orb',    'Starlight',             'default', null, null, 5),
  ('orb-moon-silver',       'orb',    'Moon silver',           'level',   3,    'Reach 💜 Purple Heart', 6),
  ('charm-sparkle',         'charm',  'Sparkle',               'default', null, null, 1),
  ('charm-heart',           'charm',  'Heart',                 'default', null, null, 2),
  ('charm-star',            'charm',  'Star',                  'default', null, null, 3),
  ('charm-moon',            'charm',  'Moon',                  'streak',  null, '30-day trivia bracelet', 4),
  ('effect-orbit-ring',     'effect', 'Orbit ring',            'default', null, null, 1),
  ('effect-halo',           'effect', 'Halo',                  'streak',  null, '7-day trivia bracelet', 2),
  ('effect-cosmic',         'effect', 'Cosmic',                'level',   5,    'Reach 🪐 Cosmic ARMY', 3),
  ('frame-army-star',       'frame',  'ARMY Star frame',       'level',   4,    'Reach 🌟 ARMY Star', 1),
  ('badge-rising-army',     'badge',  'Rising ARMY badge',     'level',   2,    'Reach ⭐ Rising ARMY', 1),
  ('badge-universe-legend', 'badge',  'Universe Legend badge', 'level',   6,    'Reach ✨ Universe Legend', 2);

create table public.member_unlocks (
  member_id uuid not null references public.profiles (id) on delete cascade,
  unlockable_slug text not null references public.unlockables (slug),
  source text not null,
  unlocked_at timestamptz not null default now(),
  primary key (member_id, unlockable_slug)
);

-- ---------------------------------------------------------------------
-- Badges (the "charm bracelet" achievements)
-- ---------------------------------------------------------------------
create table public.badges (
  slug text primary key,
  name text not null,
  how_to_earn text not null,
  sort_order smallint not null
);
insert into public.badges (slug, name, how_to_earn, sort_order) values
  ('new-recruit',      'New Recruit',      'Made your ARMY ID',         1),
  ('purple-ocean',     'Purple Ocean',     'Voted every open poll',     2),
  ('ot7-keeper',       'OT7 Keeper',       'Lit all 7 stars',           3),
  ('borahae-bringer',  'Borahae Bringer',  'Sent 100 Borahae',          4),
  ('song-warrior',     'Song Warrior',     '50 Song Wars votes',        5),
  ('streak-starter',   'Streak Starter',   '7-day trivia bracelet',     6),
  ('golden-army',      'Golden ARMY',      'Perfect hard trivia set',   7),
  ('universe-painter', 'Universe Painter', 'Pick the winning colour',   8);

create table public.member_badges (
  member_id uuid not null references public.profiles (id) on delete cascade,
  badge_slug text not null references public.badges (slug),
  earned_at timestamptz not null default now(),
  primary key (member_id, badge_slug)
);

-- ---------------------------------------------------------------------
-- Stardust ledger. Unique (member, reason, ref) makes awards idempotent.
-- ---------------------------------------------------------------------
create table public.stardust_ledger (
  id bigint generated always as identity primary key,
  member_id uuid not null references public.profiles (id) on delete cascade,
  reason text not null check (reason in (
    'checkin', 'vote_poll', 'vote_song_wars_round', 'trivia_complete',
    'trivia_correct', 'profile_complete', 'streak_3', 'streak_7')),
  ref text not null default '',
  amount integer not null check (amount > 0),
  community_day date not null,
  created_at timestamptz not null default now(),
  unique (member_id, reason, ref)
);
create index stardust_ledger_member_day_idx on public.stardust_ledger (member_id, community_day);

-- ---------------------------------------------------------------------
-- Daily check-ins and streaks
-- ---------------------------------------------------------------------
create table public.checkins (
  member_id uuid not null references public.profiles (id) on delete cascade,
  community_day date not null,
  created_at timestamptz not null default now(),
  primary key (member_id, community_day)
);
create index checkins_day_idx on public.checkins (community_day);

create table public.streaks (
  member_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('checkin', 'trivia')),
  current_count integer not null default 0,
  best_count integer not null default 0,
  last_day date,
  primary key (member_id, kind)
);

-- ---------------------------------------------------------------------
-- Activity events (Home feed + Profile ticket stubs)
-- ---------------------------------------------------------------------
create table public.activity_events (
  id bigint generated always as identity primary key,
  member_id uuid references public.profiles (id) on delete cascade,
  type text not null,
  payload jsonb not null default '{}'::jsonb,
  is_public boolean not null default false,
  created_at timestamptz not null default now()
);
create index activity_events_member_idx on public.activity_events (member_id, created_at desc);
create index activity_events_public_idx on public.activity_events (created_at desc) where is_public;

-- ---------------------------------------------------------------------
-- Categories (shared by Trivia and Song Wars)
-- ---------------------------------------------------------------------
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 2 and 40),
  description text not null default '' check (char_length(description) <= 140),
  kind text not null check (kind in ('trivia', 'song_wars', 'both')),
  sort_order integer not null default 0,
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index categories_name_lower_key on public.categories (lower(name));

insert into public.categories (name, description, kind, sort_order) values
  ('Title tracks',        'Lead singles across every era',        'song_wars', 1),
  ('B-sides & deep cuts', 'Album tracks ARMY swear by',           'song_wars', 2),
  ('Solo era',            'Solo releases from each member',       'both',      3),
  ('Stages',              'Iconic live performances',             'song_wars', 4),
  ('Eras & albums',       'Releases, eras and concepts',          'trivia',    5),
  ('Members',             'The seven, their roles and stories',   'trivia',    6),
  ('Fandom lore',         'ARMY culture, Borahae and Festa',      'trivia',    7),
  ('Firsts & records',    'Debuts, charts and milestones',        'trivia',    8);

-- ---------------------------------------------------------------------
-- Admin action log (who changed what, PRD §4.8)
-- ---------------------------------------------------------------------
create table public.admin_actions_log (
  id bigint generated always as identity primary key,
  admin_id uuid not null references public.profiles (id),
  action text not null,
  entity_type text not null,
  entity_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index admin_actions_log_created_idx on public.admin_actions_log (created_at desc);

-- =====================================================================
-- Functions
-- =====================================================================

create function public.is_admin()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles where id = (select auth.uid()) and role = 'admin'
  )
$$;

-- Nickname availability check for the sign-up form.
create function public.nickname_available(p_nickname text)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select p_nickname ~ '^[A-Za-z0-9_]{3,20}$'
     and not exists (select 1 from public.profiles where lower(nickname) = lower(p_nickname))
$$;

-- Award Stardust. Internal only: features call it from their own
-- security-definer functions, never directly from the browser.
create function public.award_stardust(p_member uuid, p_reason text, p_ref text default '')
returns integer
language plpgsql security definer
set search_path = ''
as $$
declare
  v_amount integer;
  v_rows integer;
  v_lifetime integer;
  v_old_level smallint;
  v_new_level smallint;
begin
  select (rewards ->> p_reason)::integer into v_amount
  from public.community_settings where id = 1;
  if v_amount is null or v_amount <= 0 then
    raise exception 'Unknown Stardust reason: %', p_reason;
  end if;

  insert into public.stardust_ledger (member_id, reason, ref, amount, community_day)
  values (p_member, p_reason, coalesce(p_ref, ''), v_amount, public.community_day())
  on conflict (member_id, reason, ref) do nothing;
  get diagnostics v_rows = row_count;
  if v_rows = 0 then
    return 0; -- already awarded
  end if;

  -- RETURNING sees the new lifetime and the (unchanged) old level.
  update public.profiles
     set lifetime_stardust = lifetime_stardust + v_amount
   where id = p_member
  returning lifetime_stardust, level into v_lifetime, v_old_level;

  select max(level) into v_new_level from public.levels where min_stardust <= v_lifetime;

  if v_new_level > v_old_level then
    update public.profiles set level = v_new_level where id = p_member;

    insert into public.member_unlocks (member_id, unlockable_slug, source)
    select p_member, slug, 'level'
      from public.unlockables
     where source = 'level' and required_level <= v_new_level
    on conflict do nothing;

    insert into public.activity_events (member_id, type, payload, is_public)
    values (p_member, 'level_up',
            jsonb_build_object('from', v_old_level, 'to', v_new_level), true);
  end if;

  return v_amount;
end;
$$;

-- Daily check-in ("Raise my lightstick"). +5, streak bonuses at day 3 and 7.
create function public.check_in()
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_day date := public.community_day();
  v_rows integer;
  v_last date;
  v_current integer;
  v_awarded integer := 0;
  v_start date;
begin
  if v_uid is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  insert into public.checkins (member_id, community_day) values (v_uid, v_day)
  on conflict do nothing;
  get diagnostics v_rows = row_count;

  if v_rows = 1 then
    select last_day, current_count into v_last, v_current
      from public.streaks where member_id = v_uid and kind = 'checkin' for update;

    if not found then
      v_current := 1;
      insert into public.streaks (member_id, kind, current_count, best_count, last_day)
      values (v_uid, 'checkin', 1, 1, v_day);
    else
      v_current := case when v_last = v_day - 1 then v_current + 1 else 1 end;
      update public.streaks
         set current_count = v_current,
             best_count = greatest(best_count, v_current),
             last_day = v_day
       where member_id = v_uid and kind = 'checkin';
    end if;

    v_awarded := public.award_stardust(v_uid, 'checkin', v_day::text);

    -- Bonuses are keyed to the streak's start day: once per streak (PRD §5.6).
    v_start := v_day - (v_current - 1);
    if v_current = 3 then
      v_awarded := v_awarded + public.award_stardust(v_uid, 'streak_3', v_start::text);
    elsif v_current = 7 then
      v_awarded := v_awarded + public.award_stardust(v_uid, 'streak_7', v_start::text);
    end if;
  end if;

  return jsonb_build_object(
    'already_checked_in', v_rows = 0,
    'awarded', v_awarded
  );
end;
$$;

-- Everything the member chrome + Daily Stardust progress needs, in one call.
create function public.get_my_status()
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_day date := public.community_day();
  v_result jsonb;
begin
  if v_uid is null then
    return null;
  end if;

  select jsonb_build_object(
    'id', p.id,
    'army_no', p.army_no,
    'nickname', p.nickname,
    'planet', p.planet,
    'bias', p.bias,
    'wrecker', p.wrecker,
    'role', p.role,
    'lifetime_stardust', p.lifetime_stardust,
    'level', p.level,
    'level_seen', p.level_seen,
    'joined_at', p.created_at,
    'community_day', v_day,
    'today_stardust', coalesce((
      select sum(amount) from public.stardust_ledger
       where member_id = v_uid and community_day = v_day), 0),
    'checked_in_today', exists (
      select 1 from public.checkins where member_id = v_uid and community_day = v_day),
    'checkin_streak', coalesce((
      select case when s.last_day >= v_day - 1 then s.current_count else 0 end
        from public.streaks s where s.member_id = v_uid and s.kind = 'checkin'), 0),
    'lights_today', (select count(*) from public.checkins where community_day = v_day)
  ) into v_result
  from public.profiles p
  where p.id = v_uid;

  return v_result;
end;
$$;

-- Mark the level-up moment as seen.
create function public.ack_level_up()
returns void
language sql security definer
set search_path = ''
as $$
  update public.profiles set level_seen = level where id = (select auth.uid());
$$;

-- Award "Complete your profile" (+15) once all parts are done. Called by
-- the Profile studio (Scope 5); safe to call any time.
create function public.evaluate_profile_completion(p_member uuid)
returns boolean
language plpgsql security definer
set search_path = ''
as $$
declare
  v_complete boolean;
begin
  select p.bias is not null and p.wrecker is not null and c.saved_at is not null
    into v_complete
    from public.profiles p
    join public.photocard_settings c on c.member_id = p.id
   where p.id = p_member and p.profile_completed_at is null;

  if coalesce(v_complete, false) then
    update public.profiles set profile_completed_at = now() where id = p_member;
    perform public.award_stardust(p_member, 'profile_complete', '');
    return true;
  end if;
  return false;
end;
$$;

-- Create the ARMY ID when an auth user is created (sign-up metadata).
create function public.handle_new_user()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_nickname text := nullif(trim(m ->> 'nickname'), '');
begin
  insert into public.profiles (id, nickname, planet, bias, wrecker)
  values (
    new.id,
    coalesce(v_nickname, 'ARMY_' || substr(replace(new.id::text, '-', ''), 1, 8)),
    coalesce(nullif(m ->> 'planet', ''), 'lilac-moon'),
    nullif(m ->> 'bias', ''),
    nullif(m ->> 'wrecker', '')
  );

  insert into public.photocard_settings (member_id) values (new.id);

  insert into public.member_unlocks (member_id, unlockable_slug, source)
  select new.id, slug, 'default' from public.unlockables where source = 'default';

  insert into public.member_badges (member_id, badge_slug) values (new.id, 'new-recruit');

  insert into public.activity_events (member_id, type, payload, is_public)
  values (new.id, 'joined', '{}'::jsonb, true);

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Keep updated_at fresh.
create function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger categories_touch before update on public.categories
  for each row execute function public.touch_updated_at();
create trigger photocard_settings_touch before update on public.photocard_settings
  for each row execute function public.touch_updated_at();

-- =====================================================================
-- Privileges + Row Level Security
-- =====================================================================

revoke all on function public.award_stardust(uuid, text, text) from public, anon, authenticated;
revoke all on function public.evaluate_profile_completion(uuid) from public, anon, authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.check_in() from public, anon;
revoke all on function public.get_my_status() from public, anon;
revoke all on function public.ack_level_up() from public, anon;
grant execute on function public.check_in() to authenticated;
grant execute on function public.get_my_status() to authenticated;
grant execute on function public.ack_level_up() to authenticated;
grant execute on function public.nickname_available(text) to anon, authenticated;
grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.community_day(timestamptz) to anon, authenticated;

alter table public.community_settings enable row level security;
alter table public.levels              enable row level security;
alter table public.profiles            enable row level security;
alter table public.photocard_settings  enable row level security;
alter table public.unlockables         enable row level security;
alter table public.member_unlocks      enable row level security;
alter table public.badges              enable row level security;
alter table public.member_badges       enable row level security;
alter table public.stardust_ledger     enable row level security;
alter table public.checkins            enable row level security;
alter table public.streaks             enable row level security;
alter table public.activity_events     enable row level security;
alter table public.categories          enable row level security;
alter table public.admin_actions_log   enable row level security;

-- Start from nothing, then grant exactly what's needed.
revoke all on all tables in schema public from anon, authenticated;

-- Public reference data + public ARMY ID data.
grant select on public.community_settings, public.levels, public.unlockables,
                public.badges, public.profiles, public.photocard_settings,
                public.member_unlocks, public.member_badges
  to anon, authenticated;

create policy "reference data is public" on public.community_settings for select using (true);
create policy "levels are public"        on public.levels             for select using (true);
create policy "unlockables are public"   on public.unlockables        for select using (true);
create policy "badges are public"        on public.badges             for select using (true);
create policy "ARMY IDs are public"      on public.profiles           for select using (true);
create policy "photocards are public"    on public.photocard_settings for select using (true);
create policy "unlocks are public"       on public.member_unlocks     for select using (true);
create policy "earned badges are public" on public.member_badges      for select using (true);

-- Private member data: own rows (admins see all).
grant select on public.stardust_ledger, public.checkins, public.streaks to authenticated;
create policy "own ledger" on public.stardust_ledger for select to authenticated
  using (member_id = (select auth.uid()) or (select public.is_admin()));
create policy "own checkins" on public.checkins for select to authenticated
  using (member_id = (select auth.uid()) or (select public.is_admin()));
create policy "own streaks" on public.streaks for select to authenticated
  using (member_id = (select auth.uid()) or (select public.is_admin()));

grant select on public.activity_events to anon, authenticated;
create policy "public or own activity" on public.activity_events for select
  using (is_public or member_id = (select auth.uid()) or (select public.is_admin()));

-- Categories: everyone reads active ones; admins manage all.
grant select on public.categories to anon, authenticated;
grant insert, update, delete on public.categories to authenticated;
create policy "active categories are public" on public.categories for select
  using (not is_archived or (select public.is_admin()));
create policy "admins insert categories" on public.categories for insert to authenticated
  with check ((select public.is_admin()));
create policy "admins update categories" on public.categories for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "admins delete categories" on public.categories for delete to authenticated
  using ((select public.is_admin()));

-- Admin log: admins read all, write their own entries.
grant select, insert on public.admin_actions_log to authenticated;
create policy "admins read log" on public.admin_actions_log for select to authenticated
  using ((select public.is_admin()));
create policy "admins write own log entries" on public.admin_actions_log for insert to authenticated
  with check ((select public.is_admin()) and admin_id = (select auth.uid()));
