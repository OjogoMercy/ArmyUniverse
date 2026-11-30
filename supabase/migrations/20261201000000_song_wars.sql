-- =====================================================================
-- Army Universe · Scope 2 · Song Wars (PRD §6)
-- Tournaments, songs, rounds, matches, sealed votes, round progression.
-- Rounds advance lazily on every read/vote (sw_advance) and, where
-- pg_cron is available, every minute as well.
-- =====================================================================

create table public.tournaments (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) between 1 and 60),
  description text not null default '' check (char_length(description) <= 240),
  category_id uuid references public.categories (id) on delete restrict,
  cover_image_path text check (cover_image_path is null or cover_image_path ~ '^tournaments/[A-Za-z0-9._-]{1,100}$'),
  cover_image_alt text not null default '' check (char_length(cover_image_alt) <= 140),
  show_live_pct boolean not null default false,
  status public.content_status not null default 'draft',
  rounds smallint not null default 4 check (rounds between 3 and 6),
  round_hours smallint not null default 24 check (round_hours in (12, 24, 48, 72)),
  starts_at timestamptz,
  seeding text not null default 'list' check (seeding in ('list', 'random')),
  shuffle_seed integer not null default 1,
  current_round smallint not null default 0,
  paused_at timestamptz,
  created_by uuid references public.profiles (id) on delete set null,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index tournaments_status_idx on public.tournaments (status, published_at desc);
create trigger tournaments_touch before update on public.tournaments
  for each row execute function public.touch_updated_at();

create table public.tournament_songs (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments (id) on delete cascade,
  seed smallint not null check (seed >= 1),
  title text not null check (char_length(trim(title)) between 1 and 80),
  artist text not null default 'BTS' check (char_length(artist) <= 60),
  album text not null default '' check (char_length(album) <= 80),
  year smallint check (year between 1990 and 2100),
  artwork_path text check (artwork_path is null or artwork_path ~ '^songs/[A-Za-z0-9._-]{1,100}$'),
  artwork_alt text not null default '' check (char_length(artwork_alt) <= 140),
  constraint tournament_songs_seed_key unique (tournament_id, seed) deferrable initially deferred
);

create table public.tournament_rounds (
  tournament_id uuid not null references public.tournaments (id) on delete cascade,
  round_no smallint not null check (round_no between 1 and 6),
  opens_at timestamptz not null,
  closes_at timestamptz not null,
  status text not null default 'upcoming' check (status in ('upcoming', 'live', 'closed')),
  closed_at timestamptz,
  primary key (tournament_id, round_no)
);

create table public.matches (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null,
  round_no smallint not null,
  slot smallint not null,
  song_a uuid not null references public.tournament_songs (id),
  song_b uuid not null references public.tournament_songs (id),
  winner uuid references public.tournament_songs (id),
  unique (tournament_id, round_no, slot),
  foreign key (tournament_id, round_no) references public.tournament_rounds (tournament_id, round_no) on delete cascade
);

create table public.match_votes (
  match_id uuid not null references public.matches (id) on delete cascade,
  member_id uuid not null references public.profiles (id) on delete cascade,
  song_id uuid not null references public.tournament_songs (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (match_id, member_id)
);
create index match_votes_created_idx on public.match_votes (created_at);
create index match_votes_member_idx on public.match_votes (member_id);

-- =====================================================================
-- Internal helpers
-- =====================================================================

create function public.sw_log(p_tournament uuid, p_action text, p_details jsonb default '{}'::jsonb)
returns void
language sql security definer
set search_path = ''
as $$
  insert into public.admin_actions_log (admin_id, action, entity_type, entity_id, details)
  select auth.uid(), p_action, 'tournament', p_tournament::text, p_details
  where auth.uid() is not null and exists (select 1 from public.profiles where id = auth.uid());
$$;

-- Close a round: pick winners (more votes; tie → higher seed), then build
-- the next round's matches or finish the tournament.
create function public.sw_close_round(p_tournament uuid, p_round smallint)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_rounds smallint;
  v_title text;
  v_champion text;
begin
  update public.matches m
     set winner = w.winner
    from (
      select mm.id,
             case
               when coalesce(c.va, 0) > coalesce(c.vb, 0) then mm.song_a
               when coalesce(c.vb, 0) > coalesce(c.va, 0) then mm.song_b
               when sa.seed <= sb.seed then mm.song_a
               else mm.song_b
             end as winner
        from public.matches mm
        join public.tournament_songs sa on sa.id = mm.song_a
        join public.tournament_songs sb on sb.id = mm.song_b
        left join lateral (
          select count(*) filter (where v.song_id = mm.song_a) as va,
                 count(*) filter (where v.song_id = mm.song_b) as vb
            from public.match_votes v where v.match_id = mm.id
        ) c on true
       where mm.tournament_id = p_tournament and mm.round_no = p_round
    ) w
   where m.id = w.id;

  update public.tournament_rounds
     set status = 'closed', closed_at = now(), closes_at = least(closes_at, now())
   where tournament_id = p_tournament and round_no = p_round;

  select rounds, title into v_rounds, v_title from public.tournaments where id = p_tournament;

  if p_round >= v_rounds then
    update public.tournaments set status = 'closed' where id = p_tournament;
    select s.title into v_champion
      from public.matches m join public.tournament_songs s on s.id = m.winner
     where m.tournament_id = p_tournament and m.round_no = p_round
     limit 1;
    insert into public.activity_events (member_id, type, payload, is_public)
    values (null, 'song_wars_champion', jsonb_build_object('tournament', v_title, 'song', v_champion), true);
  else
    insert into public.matches (tournament_id, round_no, slot, song_a, song_b)
    select p_tournament, p_round + 1, a.slot / 2, a.winner, b.winner
      from public.matches a
      join public.matches b
        on b.tournament_id = a.tournament_id and b.round_no = a.round_no and b.slot = a.slot + 1
     where a.tournament_id = p_tournament and a.round_no = p_round and a.slot % 2 = 0;
    insert into public.activity_events (member_id, type, payload, is_public)
    values (null, 'song_wars_round_closed',
            jsonb_build_object('tournament', v_title, 'round', p_round, 'rounds', v_rounds), true);
  end if;
end;
$$;

-- Bring a tournament up to date with the clock. Safe to call any time.
create function public.sw_advance(p_tournament uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  t public.tournaments%rowtype;
  r public.tournament_rounds%rowtype;
  nxt public.tournament_rounds%rowtype;
  guard integer := 0;
begin
  loop
    guard := guard + 1;
    exit when guard > 20;

    select * into t from public.tournaments where id = p_tournament for update;
    exit when not found;

    if t.status = 'scheduled' then
      select * into r from public.tournament_rounds where tournament_id = t.id and round_no = 1;
      exit when not found or now() < r.opens_at;
      update public.tournament_rounds set status = 'live' where tournament_id = t.id and round_no = 1;
      update public.tournaments set status = 'live', current_round = 1 where id = t.id;
      continue;
    end if;

    exit when t.status <> 'live' or t.current_round < 1;

    select * into r from public.tournament_rounds where tournament_id = t.id and round_no = t.current_round;
    exit when not found;

    if r.status = 'live' and now() >= r.closes_at then
      perform public.sw_close_round(t.id, r.round_no);
      continue;
    end if;

    if r.status = 'closed' then
      select * into nxt from public.tournament_rounds
       where tournament_id = t.id and round_no = r.round_no + 1;
      exit when not found or nxt.status <> 'upcoming' or now() < nxt.opens_at;
      update public.tournament_rounds set status = 'live' where tournament_id = t.id and round_no = nxt.round_no;
      update public.tournaments set current_round = nxt.round_no where id = t.id;
      continue;
    end if;

    exit;
  end loop;
end;
$$;

create function public.sw_advance_all()
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  for v_id in select id from public.tournaments where status in ('scheduled', 'live') loop
    perform public.sw_advance(v_id);
  end loop;
end;
$$;

-- =====================================================================
-- Admin: drafts, publishing, live controls
-- =====================================================================

-- Save a draft (details + full song list, list order = seed order).
-- Returns { id, removed_artwork: [paths] } so the caller can clean up files.
create function public.save_tournament_draft(p jsonb)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_id uuid := nullif(p ->> 'id', '')::uuid;
  v_status public.content_status;
  v_removed jsonb;
begin
  if not public.is_admin() then
    raise exception 'Only admins can do that' using errcode = '42501';
  end if;

  if v_id is not null then
    select status into v_status from public.tournaments where id = v_id for update;
    if not found then
      v_id := null; -- treat as new
    elsif v_status <> 'draft' then
      raise exception 'Only drafts can be edited. Unpublish it first.' using errcode = 'P0001';
    end if;
  end if;

  if v_id is null then
    insert into public.tournaments (id, title, created_by)
    values (coalesce(nullif(p ->> 'id', '')::uuid, gen_random_uuid()), coalesce(nullif(trim(p ->> 'title'), ''), 'Untitled tournament'), auth.uid())
    returning id into v_id;
  end if;

  update public.tournaments set
    title = coalesce(nullif(trim(p ->> 'title'), ''), 'Untitled tournament'),
    description = coalesce(p ->> 'description', ''),
    category_id = nullif(p ->> 'category_id', '')::uuid,
    cover_image_path = nullif(p ->> 'cover_image_path', ''),
    cover_image_alt = coalesce(p ->> 'cover_image_alt', ''),
    show_live_pct = coalesce((p ->> 'show_live_pct')::boolean, false),
    rounds = coalesce((p ->> 'rounds')::smallint, 4),
    round_hours = coalesce((p ->> 'round_hours')::smallint, 24),
    starts_at = nullif(p ->> 'starts_at', '')::timestamptz,
    seeding = coalesce(p ->> 'seeding', 'list'),
    shuffle_seed = coalesce((p ->> 'shuffle_seed')::integer, 1)
  where id = v_id;

  select coalesce(jsonb_agg(artwork_path), '[]'::jsonb) into v_removed
    from public.tournament_songs
   where tournament_id = v_id and artwork_path is not null
     and id not in (select (e ->> 'id')::uuid from jsonb_array_elements(coalesce(p -> 'songs', '[]'::jsonb)) e);

  delete from public.tournament_songs
   where tournament_id = v_id
     and id not in (select (e ->> 'id')::uuid from jsonb_array_elements(coalesce(p -> 'songs', '[]'::jsonb)) e);

  insert into public.tournament_songs (id, tournament_id, seed, title, artist, album, year, artwork_path, artwork_alt)
  select (s ->> 'id')::uuid, v_id, i::smallint,
         trim(s ->> 'title'),
         coalesce(nullif(trim(s ->> 'artist'), ''), 'BTS'),
         coalesce(trim(s ->> 'album'), ''),
         nullif(s ->> 'year', '')::smallint,
         nullif(s ->> 'artwork_path', ''),
         coalesce(s ->> 'artwork_alt', '')
    from jsonb_array_elements(coalesce(p -> 'songs', '[]'::jsonb)) with ordinality as e(s, i)
  on conflict (id) do update set
    seed = excluded.seed, title = excluded.title, artist = excluded.artist, album = excluded.album,
    year = excluded.year, artwork_path = excluded.artwork_path, artwork_alt = excluded.artwork_alt
  where public.tournament_songs.tournament_id = v_id;

  perform public.sw_log(v_id, 'save_draft');
  return jsonb_build_object('id', v_id, 'removed_artwork', v_removed);
end;
$$;

-- Publish: build rounds + first-round matches from the given pairs
-- (computed by the app so the preview and the result always match).
create function public.publish_tournament(p_id uuid, p_pairs jsonb, p_start_now boolean)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  t public.tournaments%rowtype;
  v_size integer;
  v_start timestamptz;
  v_total integer;
  v_distinct integer;
  v_valid integer;
begin
  if not public.is_admin() then
    raise exception 'Only admins can do that' using errcode = '42501';
  end if;
  select * into t from public.tournaments where id = p_id for update;
  if not found then
    raise exception 'Tournament not found' using errcode = 'P0002';
  end if;
  if t.status not in ('draft', 'scheduled') then
    raise exception 'This tournament is already running' using errcode = 'P0001';
  end if;

  v_size := (2 ^ t.rounds)::integer;
  if (select count(*) from public.tournament_songs where tournament_id = p_id) < v_size then
    raise exception 'Add more songs: the bracket needs %', v_size using errcode = 'P0001';
  end if;
  if jsonb_typeof(p_pairs) <> 'array' or jsonb_array_length(p_pairs) <> v_size / 2 then
    raise exception 'Matchups don''t fit a %-song bracket', v_size using errcode = 'P0001';
  end if;

  with ids as (
    select (e ->> 0)::uuid as id from jsonb_array_elements(p_pairs) e
    union all
    select (e ->> 1)::uuid from jsonb_array_elements(p_pairs) e
  )
  select count(*), count(distinct id),
         count(*) filter (where id in (select s.id from public.tournament_songs s where s.tournament_id = p_id and s.seed <= v_size))
    into v_total, v_distinct, v_valid
    from ids;
  if v_total <> v_size or v_distinct <> v_size or v_valid <> v_size then
    raise exception 'Matchups must use each bracket song exactly once' using errcode = 'P0001';
  end if;

  if not p_start_now and t.starts_at is null then
    raise exception 'Pick a start date and time' using errcode = 'P0001';
  end if;
  v_start := case when p_start_now or t.starts_at <= now() then now() else t.starts_at end;

  delete from public.tournament_rounds where tournament_id = p_id;

  insert into public.tournament_rounds (tournament_id, round_no, opens_at, closes_at, status)
  select p_id, r::smallint,
         v_start + make_interval(hours => ((r - 1) * t.round_hours)::int),
         v_start + make_interval(hours => (r * t.round_hours)::int),
         case when r = 1 and v_start <= now() then 'live' else 'upcoming' end
    from generate_series(1, t.rounds) r;

  insert into public.matches (tournament_id, round_no, slot, song_a, song_b)
  select p_id, 1, (i - 1)::smallint, (e ->> 0)::uuid, (e ->> 1)::uuid
    from jsonb_array_elements(p_pairs) with ordinality as x(e, i);

  update public.tournaments set
    status = case when v_start <= now() then 'live'::public.content_status else 'scheduled'::public.content_status end,
    current_round = case when v_start <= now() then 1 else 0 end,
    starts_at = v_start,
    published_at = now(),
    paused_at = null
  where id = p_id;

  perform public.sw_log(p_id, case when v_start <= now() then 'publish_live' else 'publish_scheduled' end,
                        jsonb_build_object('starts_at', v_start));

  return jsonb_build_object('status', case when v_start <= now() then 'live' else 'scheduled' end, 'starts_at', v_start);
end;
$$;

-- Live controls and lifecycle actions in one place.
create function public.admin_tournament_action(p_id uuid, p_action text)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  t public.tournaments%rowtype;
  r public.tournament_rounds%rowtype;
  v_delta interval;
  v_artwork jsonb := '[]'::jsonb;
begin
  if not public.is_admin() then
    raise exception 'Only admins can do that' using errcode = '42501';
  end if;
  perform public.sw_advance(p_id);
  select * into t from public.tournaments where id = p_id for update;
  if not found then
    raise exception 'Tournament not found' using errcode = 'P0002';
  end if;

  case p_action
    when 'pause' then
      if t.status <> 'live' then raise exception 'Only a live tournament can be paused' using errcode = 'P0001'; end if;
      update public.tournaments set status = 'paused', paused_at = now() where id = p_id;

    when 'resume' then
      if t.status <> 'paused' then raise exception 'It isn''t paused' using errcode = 'P0001'; end if;
      v_delta := now() - t.paused_at;
      -- Freeze the clock: push every unfinished round back by the pause.
      update public.tournament_rounds
         set closes_at = closes_at + v_delta,
             opens_at = case when status = 'upcoming' then opens_at + v_delta else opens_at end
       where tournament_id = p_id and status <> 'closed';
      update public.tournaments set status = 'live', paused_at = null where id = p_id;

    when 'end_round' then
      if t.status not in ('live', 'paused') then raise exception 'Nothing to end' using errcode = 'P0001'; end if;
      select * into r from public.tournament_rounds where tournament_id = p_id and round_no = t.current_round;
      if not found or r.status <> 'live' then raise exception 'The current round isn''t open' using errcode = 'P0001'; end if;
      if t.status = 'paused' then
        update public.tournaments set status = 'live', paused_at = null where id = p_id;
      end if;
      perform public.sw_close_round(p_id, r.round_no);
      -- Hold the next round until an admin starts it.
      update public.tournament_rounds set opens_at = greatest(opens_at, now() + interval '100 years')
       where tournament_id = p_id and round_no = r.round_no + 1 and status = 'upcoming';

    when 'start_next' then
      select * into r from public.tournament_rounds where tournament_id = p_id and round_no = t.current_round;
      if t.status <> 'live' or not found or r.status <> 'closed' then
        raise exception 'Finish the current round first' using errcode = 'P0001';
      end if;
      -- Re-time the next round from now and chain the rest after it.
      update public.tournament_rounds tr
         set opens_at = now() + make_interval(hours => ((tr.round_no - r.round_no - 1) * t.round_hours)::int),
             closes_at = now() + make_interval(hours => ((tr.round_no - r.round_no) * t.round_hours)::int)
       where tr.tournament_id = p_id and tr.round_no > r.round_no;
      perform public.sw_advance(p_id);

    when 'show_live_pct' then
      update public.tournaments set show_live_pct = true where id = p_id;
    when 'hide_live_pct' then
      update public.tournaments set show_live_pct = false where id = p_id;

    when 'unpublish' then
      if t.status <> 'scheduled' then raise exception 'Only a scheduled tournament can go back to draft' using errcode = 'P0001'; end if;
      delete from public.tournament_rounds where tournament_id = p_id;
      update public.tournaments set status = 'draft', current_round = 0, published_at = null where id = p_id;

    when 'archive' then
      if t.status in ('live', 'paused') then raise exception 'End the tournament before archiving it' using errcode = 'P0001'; end if;
      update public.tournaments set status = 'archived' where id = p_id;

    when 'restore' then
      if t.status <> 'archived' then raise exception 'It isn''t archived' using errcode = 'P0001'; end if;
      update public.tournaments
         set status = case when exists (select 1 from public.tournament_rounds where tournament_id = p_id)
                           then 'closed'::public.content_status else 'draft'::public.content_status end
       where id = p_id;

    when 'delete' then
      if t.status <> 'draft' then raise exception 'Only drafts can be deleted. Archive it instead.' using errcode = 'P0001'; end if;
      select coalesce(jsonb_agg(artwork_path), '[]'::jsonb) into v_artwork
        from public.tournament_songs where tournament_id = p_id and artwork_path is not null;
      if t.cover_image_path is not null then v_artwork := v_artwork || to_jsonb(t.cover_image_path); end if;
      delete from public.tournaments where id = p_id;

    else
      raise exception 'Unknown action %', p_action using errcode = 'P0001';
  end case;

  if p_action <> 'delete' then
    perform public.sw_log(p_id, p_action);
  end if;
  return jsonb_build_object('ok', true, 'removed_files', v_artwork);
end;
$$;

-- =====================================================================
-- Member-facing: board + voting
-- =====================================================================

-- The current (or given) tournament, with sealed counts hidden unless the
-- round has closed, live % is switched on, or the viewer is an admin.
create function public.song_wars_board(p_id uuid default null)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_id uuid := p_id;
  v_admin boolean := public.is_admin();
  v_uid uuid := auth.uid();
  t public.tournaments%rowtype;
  v_size integer;
begin
  if v_id is null then
    select id into v_id from public.tournaments
     where status in ('live', 'paused', 'scheduled', 'closed')
     order by case status when 'live' then 0 when 'paused' then 0 when 'scheduled' then 1 else 2 end,
              coalesce(published_at, created_at) desc
     limit 1;
    if v_id is null then
      return null;
    end if;
  end if;

  perform public.sw_advance(v_id);
  select * into t from public.tournaments where id = v_id;
  if not found or (t.status in ('draft', 'archived') and not v_admin) then
    return null;
  end if;
  v_size := (2 ^ t.rounds)::integer;

  return jsonb_build_object(
    'server_now', now(),
    'tournament', jsonb_build_object(
      'id', t.id, 'title', t.title, 'description', t.description,
      'category', (select name from public.categories where id = t.category_id),
      'cover_image_path', t.cover_image_path, 'cover_image_alt', t.cover_image_alt,
      'status', t.status, 'rounds', t.rounds, 'round_hours', t.round_hours, 'size', v_size,
      'show_live_pct', t.show_live_pct, 'current_round', t.current_round,
      'starts_at', t.starts_at, 'paused_at', t.paused_at),
    'rounds', coalesce((
      select jsonb_agg(jsonb_build_object('round_no', r.round_no, 'opens_at', r.opens_at,
                                          'closes_at', r.closes_at, 'status', r.status) order by r.round_no)
        from public.tournament_rounds r where r.tournament_id = v_id), '[]'::jsonb),
    'songs', coalesce((
      select jsonb_agg(jsonb_build_object('id', s.id, 'seed', s.seed, 'title', s.title, 'artist', s.artist,
                                          'album', s.album, 'year', s.year, 'artwork_path', s.artwork_path,
                                          'artwork_alt', s.artwork_alt) order by s.seed)
        from public.tournament_songs s where s.tournament_id = v_id and s.seed <= v_size), '[]'::jsonb),
    'matches', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', m.id, 'round_no', m.round_no, 'slot', m.slot,
               'song_a', m.song_a, 'song_b', m.song_b, 'winner', m.winner,
               'votes_a', case when reveal then c.va end,
               'votes_b', case when reveal then c.vb end,
               'my_pick', mv.song_id) order by m.round_no, m.slot)
        from public.matches m
        join public.tournament_rounds r on r.tournament_id = m.tournament_id and r.round_no = m.round_no
        cross join lateral (select v_admin or r.status = 'closed' or (t.show_live_pct and r.status = 'live') as reveal) rv
        left join lateral (
          select count(*) filter (where v.song_id = m.song_a) as va,
                 count(*) filter (where v.song_id = m.song_b) as vb
            from public.match_votes v where v.match_id = m.id
        ) c on true
        left join public.match_votes mv on mv.match_id = m.id and mv.member_id = v_uid
       where m.tournament_id = v_id), '[]'::jsonb)
  );
end;
$$;

create function public.cast_song_vote(p_match uuid, p_song uuid)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  m public.matches%rowtype;
  r public.tournament_rounds%rowtype;
  t public.tournaments%rowtype;
  v_awarded integer := 0;
  v_total integer;
begin
  if v_uid is null then
    raise exception 'Log in to vote' using errcode = '28000';
  end if;
  select * into m from public.matches where id = p_match;
  if not found then
    raise exception 'Match not found' using errcode = 'P0002';
  end if;

  perform public.sw_advance(m.tournament_id);
  select * into t from public.tournaments where id = m.tournament_id;
  select * into r from public.tournament_rounds where tournament_id = m.tournament_id and round_no = m.round_no;

  if t.status = 'paused' then
    raise exception 'Voting is paused. Back soon.' using errcode = 'P0001';
  end if;
  if t.status <> 'live' or r.status <> 'live' or now() >= r.closes_at then
    raise exception 'This round has closed' using errcode = 'P0001';
  end if;
  if p_song is distinct from m.song_a and p_song is distinct from m.song_b then
    raise exception 'That song isn''t in this match' using errcode = 'P0001';
  end if;

  insert into public.match_votes (match_id, member_id, song_id) values (p_match, v_uid, p_song)
  on conflict (match_id, member_id) do update set song_id = excluded.song_id, updated_at = now();

  v_awarded := public.award_stardust(v_uid, 'vote_song_wars_round', m.tournament_id::text || ':' || m.round_no);
  if v_awarded > 0 then
    insert into public.activity_events (member_id, type, payload, is_public)
    values (v_uid, 'song_wars_vote', jsonb_build_object('tournament', t.title, 'round', m.round_no, 'rounds', t.rounds), false);
  end if;

  select count(*) into v_total from public.match_votes where member_id = v_uid;
  if v_total >= 50 then
    insert into public.member_badges (member_id, badge_slug) values (v_uid, 'song-warrior') on conflict do nothing;
  end if;

  return jsonb_build_object('awarded', v_awarded);
end;
$$;

-- Admin KPIs for Live control.
create function public.song_wars_stats(p_id uuid)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  t public.tournaments%rowtype;
  v_hour timestamptz := date_trunc('hour', now());
begin
  if not public.is_admin() then
    raise exception 'Only admins can do that' using errcode = '42501';
  end if;
  perform public.sw_advance(p_id);
  select * into t from public.tournaments where id = p_id;
  if not found then
    return null;
  end if;

  return jsonb_build_object(
    'votes_round', (select count(*) from public.match_votes v join public.matches m on m.id = v.match_id
                     where m.tournament_id = p_id and m.round_no = t.current_round),
    'voters_round', (select count(distinct v.member_id) from public.match_votes v join public.matches m on m.id = v.match_id
                      where m.tournament_id = p_id and m.round_no = t.current_round),
    'members', (select count(*) from public.profiles),
    'last_hour', (select count(*) from public.match_votes v join public.matches m on m.id = v.match_id
                   where m.tournament_id = p_id and v.created_at >= now() - interval '1 hour'),
    'prev_hour', (select count(*) from public.match_votes v join public.matches m on m.id = v.match_id
                   where m.tournament_id = p_id and v.created_at >= now() - interval '2 hours'
                     and v.created_at < now() - interval '1 hour'),
    'hourly', (select jsonb_agg(jsonb_build_object('hour', h, 'votes', (
                  select count(*) from public.match_votes v join public.matches m on m.id = v.match_id
                   where m.tournament_id = p_id and v.created_at >= h and v.created_at < h + interval '1 hour')) order by h)
                 from generate_series(v_hour - interval '23 hours', v_hour, interval '1 hour') h),
    'log', coalesce((select jsonb_agg(jsonb_build_object('action', l.action, 'at', l.created_at, 'by', p.nickname) order by l.created_at desc)
                       from (select * from public.admin_actions_log
                              where entity_type = 'tournament' and entity_id = p_id::text
                              order by created_at desc limit 6) l
                       left join public.profiles p on p.id = l.admin_id), '[]'::jsonb)
  );
end;
$$;

-- =====================================================================
-- Privileges + RLS
-- =====================================================================
revoke all on function public.sw_log(uuid, text, jsonb) from public, anon, authenticated;
revoke all on function public.sw_close_round(uuid, smallint) from public, anon, authenticated;
revoke all on function public.sw_advance(uuid) from public, anon, authenticated;
revoke all on function public.sw_advance_all() from public, anon, authenticated;
revoke all on function public.save_tournament_draft(jsonb) from public, anon;
revoke all on function public.publish_tournament(uuid, jsonb, boolean) from public, anon;
revoke all on function public.admin_tournament_action(uuid, text) from public, anon;
revoke all on function public.song_wars_stats(uuid) from public, anon;
revoke all on function public.cast_song_vote(uuid, uuid) from public, anon;
grant execute on function public.save_tournament_draft(jsonb) to authenticated;
grant execute on function public.publish_tournament(uuid, jsonb, boolean) to authenticated;
grant execute on function public.admin_tournament_action(uuid, text) to authenticated;
grant execute on function public.song_wars_stats(uuid) to authenticated;
grant execute on function public.cast_song_vote(uuid, uuid) to authenticated;
grant execute on function public.song_wars_board(uuid) to anon, authenticated;

alter table public.tournaments       enable row level security;
alter table public.tournament_songs  enable row level security;
alter table public.tournament_rounds enable row level security;
alter table public.matches           enable row level security;
alter table public.match_votes       enable row level security;

grant select on public.tournaments, public.tournament_songs, public.tournament_rounds, public.matches
  to anon, authenticated;
grant select on public.match_votes to authenticated;

create policy "published tournaments are public" on public.tournaments for select
  using (status not in ('draft', 'archived') or (select public.is_admin()));
create policy "songs of published tournaments are public" on public.tournament_songs for select
  using (exists (select 1 from public.tournaments t where t.id = tournament_id
                  and (t.status not in ('draft', 'archived') or (select public.is_admin()))));
create policy "rounds of published tournaments are public" on public.tournament_rounds for select
  using (exists (select 1 from public.tournaments t where t.id = tournament_id
                  and (t.status not in ('draft', 'archived') or (select public.is_admin()))));
create policy "matches of published tournaments are public" on public.matches for select
  using (exists (select 1 from public.tournaments t where t.id = tournament_id
                  and (t.status not in ('draft', 'archived') or (select public.is_admin()))));
-- Votes are private: you see only your own picks (admins see all).
create policy "own votes" on public.match_votes for select to authenticated
  using (member_id = (select auth.uid()) or (select public.is_admin()));

-- Run round progression every minute where pg_cron is available.
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('song-wars-advance', '* * * * *', 'select public.sw_advance_all()');
  end if;
exception when others then
  raise notice 'pg_cron not set up (%); rounds still advance on every read and vote.', sqlerrm;
end;
$$;
