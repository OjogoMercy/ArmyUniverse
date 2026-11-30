-- =====================================================================
-- Army Universe · Explicit state machines (review fixes)
--  1. Archive/restore returns content to the state it was archived from
--  2. Scheduled polls always have an opening time (no stuck polls)
--  3. Paused polls auto-close at their closing time
--  4. Only one live colour-of-the-week vote (lock + unique index)
--  5. Live poll options are locked (ids never change under members)
--  6. Scheduling a tournament in the past is refused
--  7. Scheduled trivia sets drop questions that were unpublished
--  8. "Held" rounds use a real flag, not a far-future time
--  9. One explicit tournament phase, computed by the database
-- 10. Trivia timeouts recorded by the server; old sets marked abandoned
-- 11. One shared "effective streak" function
-- 12. Final vote counts frozen when rounds/polls close; Borahae cap reported
-- 13. Allowed status changes enforced by a trigger
-- =====================================================================

-- ---------------------------------------------------------------------
-- 13. Allowed status transitions (enforced on every update)
-- ---------------------------------------------------------------------
create table public.status_transitions (
  entity text not null,
  from_status public.content_status not null,
  to_status public.content_status not null,
  primary key (entity, from_status, to_status)
);
alter table public.status_transitions enable row level security;

insert into public.status_transitions (entity, from_status, to_status) values
  ('tournament', 'draft', 'scheduled'), ('tournament', 'draft', 'live'), ('tournament', 'draft', 'archived'),
  ('tournament', 'scheduled', 'draft'), ('tournament', 'scheduled', 'live'), ('tournament', 'scheduled', 'archived'),
  ('tournament', 'live', 'paused'), ('tournament', 'live', 'closed'),
  ('tournament', 'paused', 'live'), ('tournament', 'paused', 'closed'),
  ('tournament', 'closed', 'archived'),
  ('tournament', 'archived', 'draft'), ('tournament', 'archived', 'scheduled'), ('tournament', 'archived', 'closed'),
  ('poll', 'draft', 'scheduled'), ('poll', 'draft', 'live'), ('poll', 'draft', 'archived'),
  ('poll', 'scheduled', 'draft'), ('poll', 'scheduled', 'live'), ('poll', 'scheduled', 'closed'), ('poll', 'scheduled', 'archived'),
  ('poll', 'live', 'paused'), ('poll', 'live', 'closed'),
  ('poll', 'paused', 'live'), ('poll', 'paused', 'closed'),
  ('poll', 'closed', 'live'), ('poll', 'closed', 'archived'),
  ('poll', 'archived', 'draft'), ('poll', 'archived', 'scheduled'), ('poll', 'archived', 'closed');

create function public.enforce_status_transition()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status is distinct from old.status
     and not exists (select 1 from public.status_transitions
                      where entity = tg_argv[0] and from_status = old.status and to_status = new.status) then
    raise exception 'A % can''t go from % to %', tg_argv[0], old.status, new.status using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger tournaments_status_guard before update of status on public.tournaments
  for each row execute function public.enforce_status_transition('tournament');
create trigger polls_status_guard before update of status on public.polls
  for each row execute function public.enforce_status_transition('poll');

-- ---------------------------------------------------------------------
-- 1. Remember what was archived
-- ---------------------------------------------------------------------
alter table public.tournaments add column archived_from public.content_status;
alter table public.polls add column archived_from public.content_status;

-- ---------------------------------------------------------------------
-- 8. Held rounds + 12. frozen final counts
-- ---------------------------------------------------------------------
alter table public.tournament_rounds add column held boolean not null default false;
alter table public.matches add column votes_a_final integer, add column votes_b_final integer;
alter table public.poll_options add column final_votes integer;

-- Convert any round held with the old far-future time.
update public.tournament_rounds r
   set held = true,
       opens_at = coalesce((select p.closes_at from public.tournament_rounds p
                             where p.tournament_id = r.tournament_id and p.round_no = r.round_no - 1), now()),
       closes_at = coalesce((select p.closes_at from public.tournament_rounds p
                              where p.tournament_id = r.tournament_id and p.round_no = r.round_no - 1), now())
                   + make_interval(hours => (select round_hours from public.tournaments t where t.id = r.tournament_id)::int)
 where r.opens_at > now() + interval '50 years';

-- Freeze counts on already-closed rounds/polls.
update public.matches m set
  votes_a_final = (select count(*) from public.match_votes v where v.match_id = m.id and v.song_id = m.song_a),
  votes_b_final = (select count(*) from public.match_votes v where v.match_id = m.id and v.song_id = m.song_b)
 where m.winner is not null;
update public.poll_options o set final_votes = (select count(*) from public.poll_votes v where v.option_id = o.id)
 where exists (select 1 from public.polls p where p.id = o.poll_id and p.status in ('closed', 'archived'));

-- ---------------------------------------------------------------------
-- 11. One "effective streak" (0 when broken)
-- ---------------------------------------------------------------------
create function public.effective_streak(p_member uuid, p_kind text)
returns integer
language sql stable security definer
set search_path = ''
as $$
  select coalesce((select case when last_day >= public.community_day() - 1 then current_count else 0 end
                     from public.streaks where member_id = p_member and kind = p_kind), 0)
$$;
revoke all on function public.effective_streak(uuid, text) from public, anon, authenticated;

create or replace function public.trivia_streak(p_member uuid)
returns integer language sql stable security definer set search_path = '' as $$
  select public.effective_streak(p_member, 'trivia')
$$;

create or replace function public.get_my_status()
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
    'id', p.id, 'army_no', p.army_no, 'nickname', p.nickname, 'planet', p.planet,
    'bias', p.bias, 'wrecker', p.wrecker, 'avatar_path', p.avatar_path, 'role', p.role,
    'lifetime_stardust', p.lifetime_stardust, 'level', p.level, 'level_seen', p.level_seen,
    'joined_at', p.created_at, 'community_day', v_day,
    'today_stardust', coalesce((select sum(amount) from public.stardust_ledger where member_id = v_uid and community_day = v_day), 0),
    'checked_in_today', exists (select 1 from public.checkins where member_id = v_uid and community_day = v_day),
    'checkin_streak', public.effective_streak(v_uid, 'checkin'),
    'lights_today', (select count(*) from public.checkins where community_day = v_day)
  ) into v_result
  from public.profiles p where p.id = v_uid;
  return v_result;
end;
$$;

-- =====================================================================
-- Song Wars
-- =====================================================================

-- 9. The one place a tournament's phase is decided.
create function public.sw_phase(p_tournament uuid)
returns text
language plpgsql stable security definer
set search_path = ''
as $$
declare
  t public.tournaments%rowtype;
  cur public.tournament_rounds%rowtype;
  nxt public.tournament_rounds%rowtype;
begin
  select * into t from public.tournaments where id = p_tournament;
  if t.status = 'draft' then return 'draft'; end if;
  if t.status = 'archived' then return 'archived'; end if;
  if t.status = 'scheduled' then return 'scheduled'; end if;
  if t.status = 'paused' then return 'paused'; end if;
  if t.status = 'closed' then return 'complete'; end if;
  select * into cur from public.tournament_rounds where tournament_id = t.id and round_no = t.current_round;
  if not found or cur.status = 'live' then return 'voting'; end if;
  select * into nxt from public.tournament_rounds where tournament_id = t.id and round_no = cur.round_no + 1;
  if found and nxt.held then return 'awaiting_admin'; end if;
  return 'between_rounds';
end;
$$;
revoke all on function public.sw_phase(uuid) from public, anon, authenticated;

-- 12. Freeze final counts when a round closes.
create or replace function public.sw_close_round(p_tournament uuid, p_round smallint)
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
     set winner = w.winner, votes_a_final = w.va, votes_b_final = w.vb
    from (
      select mm.id, coalesce(c.va, 0)::int as va, coalesce(c.vb, 0)::int as vb,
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
     where m.tournament_id = p_tournament and m.round_no = p_round limit 1;
    insert into public.activity_events (member_id, type, payload, is_public)
    values (null, 'song_wars_champion', jsonb_build_object('tournament', v_title, 'song', v_champion), true);
  else
    insert into public.matches (tournament_id, round_no, slot, song_a, song_b)
    select p_tournament, p_round + 1, a.slot / 2, a.winner, b.winner
      from public.matches a
      join public.matches b on b.tournament_id = a.tournament_id and b.round_no = a.round_no and b.slot = a.slot + 1
     where a.tournament_id = p_tournament and a.round_no = p_round and a.slot % 2 = 0;
    insert into public.activity_events (member_id, type, payload, is_public)
    values (null, 'song_wars_round_closed', jsonb_build_object('tournament', v_title, 'round', p_round, 'rounds', v_rounds), true);
  end if;
end;
$$;

-- 8. Held rounds never open on their own.
create or replace function public.sw_advance(p_tournament uuid)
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
      select * into nxt from public.tournament_rounds where tournament_id = t.id and round_no = r.round_no + 1;
      exit when not found or nxt.status <> 'upcoming' or nxt.held or now() < nxt.opens_at;
      update public.tournament_rounds set status = 'live' where tournament_id = t.id and round_no = nxt.round_no;
      update public.tournaments set current_round = nxt.round_no where id = t.id;
      continue;
    end if;
    exit;
  end loop;
end;
$$;

-- 6. Refuse a "scheduled" start time that has already passed.
create or replace function public.publish_tournament(p_id uuid, p_pairs jsonb, p_start_now boolean)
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
  if not p_start_now and t.starts_at <= now() then
    raise exception 'That start time has already passed. Pick a later one, or start voting now.' using errcode = 'P0001';
  end if;
  v_start := case when p_start_now then now() else t.starts_at end;

  delete from public.tournament_rounds where tournament_id = p_id;
  insert into public.tournament_rounds (tournament_id, round_no, opens_at, closes_at, status)
  select p_id, r::smallint,
         v_start + make_interval(hours => ((r - 1) * t.round_hours)::int),
         v_start + make_interval(hours => (r * t.round_hours)::int),
         case when r = 1 and p_start_now then 'live' else 'upcoming' end
    from generate_series(1, t.rounds) r;
  insert into public.matches (tournament_id, round_no, slot, song_a, song_b)
  select p_id, 1, (i - 1)::smallint, (e ->> 0)::uuid, (e ->> 1)::uuid
    from jsonb_array_elements(p_pairs) with ordinality as x(e, i);

  update public.tournaments set
    status = case when p_start_now then 'live'::public.content_status else 'scheduled'::public.content_status end,
    current_round = case when p_start_now then 1 else 0 end,
    starts_at = v_start, published_at = now(), paused_at = null
  where id = p_id;

  perform public.sw_log(p_id, case when p_start_now then 'publish_live' else 'publish_scheduled' end, jsonb_build_object('starts_at', v_start));
  return jsonb_build_object('status', case when p_start_now then 'live' else 'scheduled' end, 'starts_at', v_start);
end;
$$;

create or replace function public.admin_tournament_action(p_id uuid, p_action text)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  t public.tournaments%rowtype;
  r public.tournament_rounds%rowtype;
  v_delta interval;
  v_artwork jsonb := '[]'::jsonb;
  v_back public.content_status;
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
      update public.tournament_rounds set held = true
       where tournament_id = p_id and round_no = r.round_no + 1 and status = 'upcoming';

    when 'start_next' then
      select * into r from public.tournament_rounds where tournament_id = p_id and round_no = t.current_round;
      if t.status <> 'live' or not found or r.status <> 'closed' then
        raise exception 'Finish the current round first' using errcode = 'P0001';
      end if;
      update public.tournament_rounds tr
         set held = false,
             opens_at = now() + make_interval(hours => ((tr.round_no - r.round_no - 1) * t.round_hours)::int),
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
      update public.tournaments set archived_from = t.status, status = 'archived' where id = p_id;

    when 'restore' then
      if t.status <> 'archived' then raise exception 'It isn''t archived' using errcode = 'P0001'; end if;
      v_back := coalesce(t.archived_from,
                         case when exists (select 1 from public.tournament_rounds where tournament_id = p_id)
                              then 'closed'::public.content_status else 'draft'::public.content_status end);
      -- A scheduled tournament whose start passed while archived goes back to draft.
      if v_back = 'scheduled' and exists (select 1 from public.tournament_rounds where tournament_id = p_id and round_no = 1 and opens_at <= now()) then
        delete from public.tournament_rounds where tournament_id = p_id;
        update public.tournaments set current_round = 0, published_at = null where id = p_id;
        v_back := 'draft';
      end if;
      update public.tournaments set status = v_back, archived_from = null where id = p_id;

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

create or replace function public.song_wars_board(p_id uuid default null)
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
      'status', t.status, 'phase', public.sw_phase(t.id),
      'rounds', t.rounds, 'round_hours', t.round_hours, 'size', v_size,
      'show_live_pct', t.show_live_pct, 'current_round', t.current_round,
      'starts_at', t.starts_at, 'paused_at', t.paused_at),
    'rounds', coalesce((
      select jsonb_agg(jsonb_build_object('round_no', r.round_no, 'opens_at', r.opens_at, 'closes_at', r.closes_at,
                                          'status', r.status, 'held', r.held) order by r.round_no)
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
               'votes_a', case when reveal then coalesce(m.votes_a_final, c.va::int) end,
               'votes_b', case when reveal then coalesce(m.votes_b_final, c.vb::int) end,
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

-- =====================================================================
-- Polls
-- =====================================================================

-- 2. A scheduled poll always has an opening time.
alter table public.polls add constraint polls_scheduled_needs_opens_at check (status <> 'scheduled' or opens_at is not null);

-- 4. At most one live colour vote.
create unique index polls_one_live_colour on public.polls (kind) where kind = 'colour_of_week' and status = 'live';

-- 12. Freeze option counts when a poll closes; clear them if it reopens.
create function public.poll_freeze_counts()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if new.status = 'closed' and old.status <> 'closed' then
    update public.poll_options o set final_votes = (select count(*) from public.poll_votes v where v.option_id = o.id)
     where o.poll_id = new.id;
  elsif new.status in ('live', 'paused') and old.status = 'closed' then
    update public.poll_options set final_votes = null where poll_id = new.id;
  end if;
  return new;
end;
$$;
create trigger polls_freeze_counts after update of status on public.polls
  for each row execute function public.poll_freeze_counts();

-- 3. Paused polls close on time too.
create or replace function public.poll_advance()
returns void
language sql security definer
set search_path = ''
as $$
  update public.polls set status = 'live'
   where status = 'scheduled' and opens_at <= now() and closes_at > now();
  update public.polls set status = 'closed'
   where status in ('live', 'scheduled', 'paused') and closes_at <= now();
$$;

-- 2 + 5. Edits keep scheduled polls valid and never change live options.
create or replace function public.save_poll(p jsonb)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_id uuid := nullif(p ->> 'id', '')::uuid;
  v_status public.content_status := 'draft';
  v_opts jsonb := coalesce(p -> 'options', '[]'::jsonb);
  v_votes integer := 0;
  v_opens timestamptz := nullif(p ->> 'opens_at', '')::timestamptz;
begin
  if not public.is_admin() then
    raise exception 'Only admins can do that' using errcode = '42501';
  end if;
  if jsonb_array_length(v_opts) not between 2 and 6 then
    raise exception 'Add between 2 and 6 options' using errcode = 'P0001';
  end if;

  if v_id is not null then
    select status into v_status from public.polls where id = v_id for update;
    if not found then
      raise exception 'Poll not found' using errcode = 'P0002';
    end if;
    select count(*) into v_votes from public.poll_votes where poll_id = v_id;
    update public.polls set
      title = trim(p ->> 'title'),
      description = coalesce(p ->> 'description', ''),
      category_id = nullif(p ->> 'category_id', '')::uuid,
      cover_image_path = nullif(p ->> 'cover_image_path', ''),
      cover_image_alt = coalesce(p ->> 'cover_image_alt', ''),
      -- Once open, the opening time is history; don't let an edit rewrite it.
      opens_at = case when v_status in ('draft', 'scheduled') then v_opens else opens_at end,
      closes_at = (p ->> 'closes_at')::timestamptz,
      -- A scheduled poll that loses its future opening time goes back to draft.
      status = case when v_status = 'scheduled' and (v_opens is null or v_opens <= now()) then 'draft'::public.content_status else status end
    where id = v_id;
  else
    insert into public.polls (kind, title, description, category_id, cover_image_path, cover_image_alt, opens_at, closes_at, created_by)
    values ('standard', trim(p ->> 'title'), coalesce(p ->> 'description', ''),
            nullif(p ->> 'category_id', '')::uuid, nullif(p ->> 'cover_image_path', ''), coalesce(p ->> 'cover_image_alt', ''),
            v_opens, (p ->> 'closes_at')::timestamptz, auth.uid())
    returning id into v_id;
  end if;

  -- Options can change only before the poll opens and before any vote.
  if v_status in ('draft', 'scheduled') and v_votes = 0 then
    -- Keep option ids stable by position.
    update public.poll_options o
       set label = trim(x.o ->> 'label'), sub = coalesce(trim(x.o ->> 'sub'), ''), image_path = nullif(x.o ->> 'image_path', '')
      from jsonb_array_elements(v_opts) with ordinality as x(o, i)
     where o.poll_id = v_id and o.position = x.i - 1;
    insert into public.poll_options (poll_id, position, label, sub, image_path)
    select v_id, (i - 1)::smallint, trim(o ->> 'label'), coalesce(trim(o ->> 'sub'), ''), nullif(o ->> 'image_path', '')
      from jsonb_array_elements(v_opts) with ordinality as x(o, i)
     where not exists (select 1 from public.poll_options po where po.poll_id = v_id and po.position = x.i - 1);
    delete from public.poll_options where poll_id = v_id and position >= jsonb_array_length(v_opts);
  end if;

  insert into public.admin_actions_log (admin_id, action, entity_type, entity_id)
  values (auth.uid(), case when p ->> 'id' is null then 'create' else 'update' end, 'poll', v_id::text);
  return v_id;
end;
$$;

create or replace function public.admin_poll_action(p_id uuid, p_action text, p_option uuid default null)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  p public.polls%rowtype;
  v_files jsonb := '[]'::jsonb;
  v_back public.content_status;
begin
  if not public.is_admin() then
    raise exception 'Only admins can do that' using errcode = '42501';
  end if;
  perform public.poll_advance();
  select * into p from public.polls where id = p_id for update;
  if not found then
    raise exception 'Poll not found' using errcode = 'P0002';
  end if;

  case p_action
    when 'publish' then
      if p.status not in ('draft', 'scheduled') then raise exception 'Already published' using errcode = 'P0001'; end if;
      if p.closes_at <= now() then raise exception 'Pick a closing time in the future' using errcode = 'P0001'; end if;
      if p.opens_at is not null and p.opens_at > now() then
        update public.polls set status = 'scheduled' where id = p_id;
      else
        update public.polls set status = 'live', opens_at = now() where id = p_id;
      end if;
    when 'unpublish' then
      if p.status <> 'scheduled' then raise exception 'Only scheduled polls can go back to draft' using errcode = 'P0001'; end if;
      update public.polls set status = 'draft' where id = p_id;
    when 'pause' then
      if p.status <> 'live' then raise exception 'Only open polls can be paused' using errcode = 'P0001'; end if;
      update public.polls set status = 'paused' where id = p_id;
    when 'resume' then
      if p.status <> 'paused' then raise exception 'It isn''t paused' using errcode = 'P0001'; end if;
      update public.polls set status = 'live' where id = p_id;
    when 'close' then
      if p.status not in ('live', 'paused') then raise exception 'It isn''t open' using errcode = 'P0001'; end if;
      update public.polls set status = 'closed', closes_at = least(closes_at, now()) where id = p_id;
    when 'reopen' then
      if p.status <> 'closed' then raise exception 'It isn''t closed' using errcode = 'P0001'; end if;
      update public.polls set status = 'live', closes_at = greatest(closes_at, now() + interval '24 hours'),
             announced_option = null, announced_at = null
       where id = p_id;
    when 'announce' then
      if p.status <> 'closed' then raise exception 'Close voting before announcing' using errcode = 'P0001'; end if;
      if not exists (select 1 from public.poll_options where id = p_option and poll_id = p_id) then
        raise exception 'Pick an option from this poll' using errcode = 'P0001';
      end if;
      update public.polls set announced_option = p_option, announced_at = now() where id = p_id;
      insert into public.activity_events (member_id, type, payload, is_public)
      values (null, 'poll_announced', jsonb_build_object('title', p.title, 'winner', (select label from public.poll_options where id = p_option)), true);
    when 'archive' then
      if p.status in ('live', 'paused') then raise exception 'Close voting before archiving' using errcode = 'P0001'; end if;
      update public.polls set archived_from = p.status, status = 'archived' where id = p_id;
    when 'restore' then
      if p.status <> 'archived' then raise exception 'It isn''t archived' using errcode = 'P0001'; end if;
      v_back := coalesce(p.archived_from,
                         case when exists (select 1 from public.poll_votes where poll_id = p_id)
                              then 'closed'::public.content_status else 'draft'::public.content_status end);
      -- A scheduled poll whose window passed while archived comes back as a draft.
      if v_back = 'scheduled' and (p.opens_at is null or p.opens_at <= now()) then
        v_back := 'draft';
      end if;
      update public.polls set status = v_back, archived_from = null where id = p_id;
    when 'delete' then
      if p.status <> 'draft' then raise exception 'Only drafts can be deleted. Archive it instead.' using errcode = 'P0001'; end if;
      select coalesce(jsonb_agg(image_path), '[]'::jsonb) into v_files from public.poll_options where poll_id = p_id and image_path is not null;
      if p.cover_image_path is not null then v_files := v_files || to_jsonb(p.cover_image_path); end if;
      delete from public.polls where id = p_id;
    else
      raise exception 'Unknown action %', p_action using errcode = 'P0001';
  end case;

  if p_action <> 'delete' then
    insert into public.admin_actions_log (admin_id, action, entity_type, entity_id, details)
    values (auth.uid(), p_action, 'poll', p_id::text, case when p_option is null then '{}'::jsonb else jsonb_build_object('option', p_option) end);
  end if;
  return jsonb_build_object('ok', true, 'removed_files', v_files);
end;
$$;

create or replace function public.admin_polls_overview()
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only admins can do that' using errcode = '42501';
  end if;
  perform public.poll_advance();
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', p.id, 'kind', p.kind, 'title', p.title, 'description', p.description,
      'category_id', p.category_id, 'cover_image_path', p.cover_image_path, 'cover_image_alt', p.cover_image_alt,
      'status', p.status, 'opens_at', p.opens_at, 'closes_at', p.closes_at,
      'announced_option', p.announced_option, 'created_at', p.created_at,
      'total', (select coalesce(sum(coalesce(o.final_votes, (select count(*) from public.poll_votes v where v.option_id = o.id))), 0)::int
                  from public.poll_options o where o.poll_id = p.id),
      'options', (select jsonb_agg(jsonb_build_object('id', o.id, 'label', o.label, 'sub', o.sub, 'image_path', o.image_path,
                                                      'votes', coalesce(o.final_votes, (select count(*) from public.poll_votes v where v.option_id = o.id)))
                                   order by o.position)
                    from public.poll_options o where o.poll_id = p.id),
      'voters', coalesce((select jsonb_agg(jsonb_build_object('nickname', pr.nickname, 'planet', pr.planet, 'at', v.created_at) order by v.created_at desc)
                            from (select * from public.poll_votes where poll_id = p.id order by created_at desc limit 50) v
                            join public.profiles pr on pr.id = v.member_id), '[]'::jsonb)
    ) order by case p.status when 'live' then 0 when 'paused' then 0 when 'scheduled' then 1 when 'draft' then 2 when 'closed' then 3 else 4 end,
               p.created_at desc)
    from public.polls p
    where p.kind = 'standard'
  ), '[]'::jsonb);
end;
$$;

-- 4. Serialise colour-week creation/resolution.
create or replace function public.colour_week()
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_day date := public.community_day();
  v_week_end date := v_day - extract(dow from v_day)::integer + 7;
  v_tz text := coalesce((select timezone from public.community_settings where id = 1), 'Africa/Lagos');
  r record;
  v_winner uuid;
  v_slug text;
  v_poll uuid;
begin
  perform pg_advisory_xact_lock(hashtext('army-universe:colour-week'));
  perform public.poll_advance();

  for r in select id from public.polls where kind = 'colour_of_week' and status = 'closed' and announced_option is null loop
    select o.id, o.sub into v_winner, v_slug
      from public.poll_options o
      left join public.poll_votes v on v.option_id = o.id
     where o.poll_id = r.id
     group by o.id, o.sub, o.position
     order by count(v.member_id) desc, o.position
     limit 1;
    update public.polls set announced_option = v_winner, announced_at = now() where id = r.id;
    if exists (select 1 from public.poll_votes where poll_id = r.id) then
      update public.community_settings set colour_of_week = v_slug, updated_at = now() where id = 1;
      insert into public.member_badges (member_id, badge_slug)
      select member_id, 'universe-painter' from public.poll_votes where option_id = v_winner
      on conflict do nothing;
    end if;
  end loop;

  select id into v_poll from public.polls where kind = 'colour_of_week' and status = 'live' limit 1;
  if v_poll is null then
    insert into public.polls (kind, title, description, status, opens_at, closes_at)
    values ('colour_of_week', 'Colour of the week · ' || to_char(v_week_end, 'DD Mon'),
            'The winner lights the universe next week.', 'live', now(), (v_week_end::timestamp at time zone v_tz))
    returning id into v_poll;
    insert into public.poll_options (poll_id, position, label, sub) values
      (v_poll, 0, 'Lavender', 'lavender'), (v_poll, 1, 'Electric blue', 'blue'), (v_poll, 2, 'Soft rose', 'rose'),
      (v_poll, 3, 'Warm ivory', 'ivory'), (v_poll, 4, 'Moon silver', 'silver');
  end if;

  return jsonb_build_object(
    'poll_id', v_poll,
    'closes_at', (select closes_at from public.polls where id = v_poll),
    'current', (select colour_of_week from public.community_settings where id = 1),
    'options', (select jsonb_agg(jsonb_build_object('id', id, 'label', label, 'slug', sub) order by position) from public.poll_options where poll_id = v_poll),
    'my_option', (select o.sub from public.poll_votes v join public.poll_options o on o.id = v.option_id
                   where v.poll_id = v_poll and v.member_id = v_uid)
  );
end;
$$;

-- =====================================================================
-- Trivia
-- =====================================================================
alter table public.trivia_attempts add column abandoned boolean not null default false;

-- 7. A stored set that hasn't been played yet swaps out unpublished questions.
create or replace function public.trivia_get_set(p_day date, p_difficulty smallint)
returns public.trivia_daily_sets
language plpgsql security definer
set search_path = ''
as $$
declare
  s public.trivia_daily_sets%rowtype;
  v_ids uuid[];
  v_keep uuid[];
  v_fill uuid[];
begin
  select * into s from public.trivia_daily_sets where community_day = p_day and difficulty = p_difficulty for update;
  if found then
    select coalesce(array_agg(x order by ord), '{}') into v_keep
      from unnest(s.question_ids) with ordinality as u(x, ord)
     where exists (select 1 from public.trivia_questions q where q.id = x and q.status = 'published');
    if array_length(v_keep, 1) is distinct from 5
       and not exists (select 1 from public.trivia_attempts a where a.community_day = p_day and a.difficulty = p_difficulty) then
      select array_agg(id) into v_fill from (
        select q.id from public.trivia_questions q
         where q.difficulty = p_difficulty and q.status = 'published' and not (q.id = any (v_keep))
         order by random() limit 5 - coalesce(array_length(v_keep, 1), 0)
      ) z;
      if coalesce(array_length(v_keep, 1), 0) + coalesce(array_length(v_fill, 1), 0) = 5 then
        update public.trivia_daily_sets set question_ids = v_keep || coalesce(v_fill, '{}')
         where community_day = p_day and difficulty = p_difficulty
        returning * into s;
      end if;
    end if;
    return s;
  end if;

  select array_agg(id) into v_ids from (
    select q.id from public.trivia_questions q
     where q.difficulty = p_difficulty and q.status = 'published'
     order by (exists (select 1 from public.trivia_daily_sets ds
                        where ds.community_day > p_day - 30 and ds.community_day < p_day and q.id = any (ds.question_ids))),
              random()
     limit 5
  ) x;
  if coalesce(array_length(v_ids, 1), 0) < 5 then
    raise exception 'Not enough published questions for this level yet' using errcode = 'P0001';
  end if;
  insert into public.trivia_daily_sets (community_day, difficulty, question_ids, source)
  values (p_day, p_difficulty, v_ids, 'auto') on conflict do nothing;
  select * into s from public.trivia_daily_sets where community_day = p_day and difficulty = p_difficulty;
  return s;
end;
$$;

-- 10. The server records a timeout itself once a question's 15s are up.
create function public.trivia_settle(p_attempt uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  a public.trivia_attempts%rowtype;
begin
  select * into a from public.trivia_attempts where id = p_attempt for update;
  if not found or a.finished_at is not null then return; end if;
  if now() - a.question_started_at > interval '15.5 seconds'
     and not exists (select 1 from public.trivia_answers where attempt_id = a.id and q_index = a.current_index) then
    insert into public.trivia_answers (attempt_id, q_index, question_id, picked, is_correct, points, ms_elapsed)
    values (a.id, a.current_index, a.question_ids[a.current_index + 1], null, false, 0,
            (extract(epoch from now() - a.question_started_at) * 1000)::integer)
    on conflict do nothing;
  end if;
end;
$$;
revoke all on function public.trivia_settle(uuid) from public, anon, authenticated;

create or replace function public.trivia_attempt_view(p_attempt uuid)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  a public.trivia_attempts%rowtype;
  q public.trivia_questions%rowtype;
  v_answered boolean;
  v_elapsed numeric;
begin
  perform public.trivia_settle(p_attempt);
  select * into a from public.trivia_attempts where id = p_attempt;
  if a.finished_at is null then
    select * into q from public.trivia_questions where id = a.question_ids[a.current_index + 1];
    v_answered := exists (select 1 from public.trivia_answers where attempt_id = a.id and q_index = a.current_index);
    v_elapsed := extract(epoch from now() - a.question_started_at);
  end if;
  return jsonb_build_object(
    'id', a.id, 'difficulty', a.difficulty, 'scored', a.scored,
    'finished', a.finished_at is not null, 'abandoned', a.abandoned,
    'index', a.current_index, 'score', a.score, 'correct', a.correct, 'stardust', a.stardust_awarded,
    'history', coalesce((select jsonb_agg(ans.is_correct order by ans.q_index) from public.trivia_answers ans where ans.attempt_id = a.id), '[]'::jsonb),
    'question', case when a.finished_at is null then jsonb_build_object(
        'text', q.text, 'options', to_jsonb(q.options), 'image_path', q.image_path, 'image_alt', q.image_alt,
        'time_left', greatest(0, 15 - v_elapsed)) end,
    'result', case when v_answered then (
        select jsonb_build_object('picked', ans.picked, 'is_correct', ans.is_correct, 'points', ans.points,
                                  'answer_index', q.answer_index, 'explanation', q.explanation)
          from public.trivia_answers ans where ans.attempt_id = a.id and ans.q_index = a.current_index) end
  );
end;
$$;

create or replace function public.trivia_today()
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_day date := public.community_day();
  v_week date := v_day - extract(dow from v_day)::integer;
  v_active uuid;
begin
  -- Sets left unfinished on an earlier day are abandoned (no Stardust, not on the chart).
  if v_uid is not null then
    update public.trivia_attempts set finished_at = now(), abandoned = true
     where member_id = v_uid and community_day < v_day and finished_at is null;
  end if;

  select id into v_active from public.trivia_attempts
   where member_id = v_uid and community_day = v_day and finished_at is null
   order by started_at desc limit 1;

  return jsonb_build_object(
    'day', v_day,
    'streak', case when v_uid is null then 0 else public.effective_streak(v_uid, 'trivia') end,
    'played_today', coalesce((
      select jsonb_agg(jsonb_build_object('difficulty', difficulty, 'scored', scored, 'finished', finished_at is not null,
                                          'score', score, 'correct', correct, 'stardust', stardust_awarded) order by started_at)
        from public.trivia_attempts where member_id = v_uid and community_day = v_day), '[]'::jsonb),
    'paused', coalesce((select bool_or(paused) from public.trivia_daily_sets where community_day = v_day), false),
    'available', (select jsonb_agg(d order by d) from generate_series(1, 3) d
                   where (select count(*) from public.trivia_questions where difficulty = d and status = 'published') >= 5
                      or exists (select 1 from public.trivia_daily_sets where community_day = v_day and difficulty = d)),
    'active', case when v_active is null then null else public.trivia_attempt_view(v_active) end,
    'board', coalesce((
      with totals as (
        select a.member_id, sum(a.score) as pts, sum(a.score) filter (where a.community_day < v_day) as pts_before
          from public.trivia_attempts a
         where a.scored and a.finished_at is not null and not a.abandoned
           and a.community_day >= v_week and a.community_day <= v_day
         group by a.member_id
      ), ranked as (
        select t.*, rank() over (order by t.pts desc) as rnk,
               case when t.pts_before is null then null else rank() over (order by coalesce(t.pts_before, 0) desc) end as rnk_before
          from totals t
      )
      select jsonb_agg(jsonb_build_object('rank', r.rnk, 'move', case when r.rnk_before is null then null else r.rnk_before - r.rnk end,
                                          'nickname', p.nickname, 'level', p.level, 'avatar_path', p.avatar_path,
                                          'points', r.pts, 'me', r.member_id = v_uid) order by r.rnk, p.nickname)
        from ranked r join public.profiles p on p.id = r.member_id
       where r.rnk <= 8 or r.member_id = v_uid), '[]'::jsonb)
  );
end;
$$;

-- =====================================================================
-- 12. Fan Zone: report throttling and the daily cap
-- =====================================================================
create or replace function public.send_borahae(p_count integer)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_day date := public.community_day();
  c public.member_counters%rowtype;
  v_req integer := least(greatest(coalesce(p_count, 0), 0), 10);
  v_n integer;
  v_before integer;
  v_today integer;
  v_throttled boolean := false;
begin
  if v_uid is null then
    raise exception 'Log in first' using errcode = '28000';
  end if;
  insert into public.member_counters (member_id) values (v_uid) on conflict do nothing;
  select * into c from public.member_counters where member_id = v_uid for update;

  v_n := v_req;
  if c.last_borahae_at is not null and now() - c.last_borahae_at < interval '900 milliseconds' then
    v_n := 0;
    v_throttled := true;
  end if;
  v_today := case when c.borahae_day is distinct from v_day then 0 else c.borahae_today end;
  v_n := least(v_n, greatest(0, 300 - v_today));
  v_before := c.borahae_total;

  update public.member_counters set
    borahae_total = borahae_total + v_n,
    borahae_today = v_today + v_n,
    borahae_day = v_day,
    last_borahae_at = case when v_n > 0 then now() else last_borahae_at end
  where member_id = v_uid;

  if v_before < 100 and v_before + v_n >= 100 then
    insert into public.member_badges (member_id, badge_slug) values (v_uid, 'borahae-bringer') on conflict do nothing;
  end if;
  if (v_before + v_n) / 1000 > v_before / 1000 then
    insert into public.activity_events (member_id, type, payload, is_public)
    values (v_uid, 'borahae_milestone', jsonb_build_object('count', ((v_before + v_n) / 1000) * 1000), true);
  end if;

  return jsonb_build_object('accepted', v_n, 'total', v_before + v_n,
                            'throttled', v_throttled, 'capped', v_today + v_n >= 300, 'daily_limit', 300);
end;
$$;

-- =====================================================================
-- Images: list files nothing points to (cleanup uses the Storage API)
-- =====================================================================
create function public.orphaned_images(p_min_age interval default interval '24 hours')
returns table (bucket text, name text)
language sql stable security definer
set search_path = ''
as $$
  select o.bucket_id, o.name
    from storage.objects o
   where o.created_at < now() - p_min_age
     and (
       (o.bucket_id = 'avatars' and not exists (select 1 from public.profiles p where p.avatar_path = o.name))
       or (o.bucket_id = 'content-images' and not exists (
             select 1 from public.categories where image_path = o.name
             union all select 1 from public.tournaments where cover_image_path = o.name
             union all select 1 from public.tournament_songs where artwork_path = o.name
             union all select 1 from public.trivia_questions where image_path = o.name
             union all select 1 from public.polls where cover_image_path = o.name
             union all select 1 from public.poll_options where image_path = o.name))
     )
   limit 500
$$;
revoke all on function public.orphaned_images(interval) from public, anon, authenticated;
grant execute on function public.orphaned_images(interval) to service_role;
