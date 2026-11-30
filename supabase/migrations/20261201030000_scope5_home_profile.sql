-- =====================================================================
-- Army Universe · Scope 5 · Home, Profile & Fan Zone (PRD §9)
-- Profile edits, photocard studio (unlock-checked), Fan Zone persistence,
-- colour of the week, community feed, profile stats.
-- =====================================================================

-- Accounts can be deleted: keep the admin log, drop the link.
alter table public.admin_actions_log alter column admin_id drop not null;
alter table public.admin_actions_log drop constraint admin_actions_log_admin_id_fkey;
alter table public.admin_actions_log
  add constraint admin_actions_log_admin_id_fkey foreign key (admin_id) references public.profiles (id) on delete set null;

-- Fan Zone counters.
create table public.member_counters (
  member_id uuid primary key references public.profiles (id) on delete cascade,
  borahae_total integer not null default 0,
  borahae_today integer not null default 0,
  borahae_day date,
  last_borahae_at timestamptz,
  ot7_completed_at timestamptz
);
alter table public.member_counters enable row level security;
grant select on public.member_counters to authenticated;
create policy "own counters" on public.member_counters for select to authenticated
  using (member_id = (select auth.uid()) or (select public.is_admin()));

-- ---------------------------------------------------------------------
-- Profile edits (nickname, planet, bias, wrecker)
-- ---------------------------------------------------------------------
create function public.update_profile(p jsonb)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_nick text := nullif(trim(p ->> 'nickname'), '');
  v_old text;
begin
  if v_uid is null then
    raise exception 'Log in first' using errcode = '28000';
  end if;
  select nickname into v_old from public.profiles where id = v_uid;
  if v_nick is not null and v_nick <> v_old then
    if v_nick !~ '^[A-Za-z0-9_]{3,20}$' then
      raise exception 'Nicknames are 3–20 letters, numbers or underscores' using errcode = 'P0001';
    end if;
    if exists (select 1 from public.profiles where lower(nickname) = lower(v_nick) and id <> v_uid) then
      raise exception '% is already taken', v_nick using errcode = 'P0001';
    end if;
  end if;

  update public.profiles set
    nickname = coalesce(v_nick, nickname),
    planet = coalesce(nullif(p ->> 'planet', ''), planet),
    bias = case when p ? 'bias' then nullif(p ->> 'bias', '') else bias end,
    wrecker = case when p ? 'wrecker' then nullif(p ->> 'wrecker', '') else wrecker end
  where id = v_uid;

  perform public.evaluate_profile_completion(v_uid);
  return jsonb_build_object('ok', true);
end;
$$;

-- ---------------------------------------------------------------------
-- Photocard studio: only unlocked items can be saved.
-- ---------------------------------------------------------------------
create function public.save_photocard(p jsonb)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_orb text := coalesce(nullif(p ->> 'orb', ''), 'lavender');
  v_charm text := coalesce(nullif(p ->> 'charm', ''), 'heart');
  v_effect text := nullif(p ->> 'effect', '');
  v_frame text := nullif(p ->> 'frame', '');
  v_stickers text[];
  v_completed boolean;
  v_check text;
begin
  if v_uid is null then
    raise exception 'Log in first' using errcode = '28000';
  end if;
  select coalesce(array_agg(x), '{}') into v_stickers
    from jsonb_array_elements_text(coalesce(p -> 'stickers', '[]'::jsonb)) x
   where x in ('tape', 'heart', 'word', 'star', 'planet', 'seven');

  foreach v_check in array array['orb-' || v_orb, 'charm-' || v_charm]
                         || case when v_effect is null then '{}'::text[] else array['effect-' || v_effect] end
                         || case when v_frame is null then '{}'::text[] else array['frame-' || v_frame] end
  loop
    if not exists (select 1 from public.member_unlocks where member_id = v_uid and unlockable_slug = v_check) then
      raise exception 'That item is still locked' using errcode = 'P0001';
    end if;
  end loop;

  update public.photocard_settings set
    orb = v_orb, charm = v_charm, effect = v_effect, frame = v_frame,
    holo = coalesce((p ->> 'holo')::boolean, true), stickers = v_stickers, saved_at = now()
  where member_id = v_uid;

  v_completed := public.evaluate_profile_completion(v_uid);
  return jsonb_build_object('ok', true, 'profile_completed', v_completed);
end;
$$;

-- ---------------------------------------------------------------------
-- Fan Zone
-- ---------------------------------------------------------------------
-- Sends are batched by the browser (up to 10 per call), at most one call
-- per second and 300 Borahae a day.
create function public.send_borahae(p_count integer)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_day date := public.community_day();
  c public.member_counters%rowtype;
  v_n integer := least(greatest(coalesce(p_count, 0), 0), 10);
  v_before integer;
begin
  if v_uid is null then
    raise exception 'Log in first' using errcode = '28000';
  end if;
  insert into public.member_counters (member_id) values (v_uid) on conflict do nothing;
  select * into c from public.member_counters where member_id = v_uid for update;

  if c.last_borahae_at is not null and now() - c.last_borahae_at < interval '900 milliseconds' then
    v_n := 0; -- too fast
  end if;
  if c.borahae_day is distinct from v_day then
    c.borahae_today := 0;
  end if;
  v_n := least(v_n, greatest(0, 300 - c.borahae_today));
  v_before := c.borahae_total;

  update public.member_counters set
    borahae_total = borahae_total + v_n,
    borahae_today = c.borahae_today + v_n,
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

  return jsonb_build_object('accepted', v_n, 'total', v_before + v_n);
end;
$$;

create function public.complete_ot7()
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_first boolean;
begin
  if v_uid is null then
    raise exception 'Log in first' using errcode = '28000';
  end if;
  insert into public.member_counters (member_id) values (v_uid) on conflict do nothing;
  update public.member_counters set ot7_completed_at = now()
   where member_id = v_uid and ot7_completed_at is null;
  v_first := found;
  if v_first then
    insert into public.member_badges (member_id, badge_slug) values (v_uid, 'ot7-keeper') on conflict do nothing;
    insert into public.activity_events (member_id, type, payload, is_public)
    values (v_uid, 'ot7_complete', '{}'::jsonb, false);
  end if;
  return jsonb_build_object('first_time', v_first);
end;
$$;

create function public.fan_zone_state()
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'borahae_total', coalesce(c.borahae_total, 0),
    'ot7_done', c.ot7_completed_at is not null)
    from (select 1) one
    left join public.member_counters c on c.member_id = (select auth.uid())
$$;

-- ---------------------------------------------------------------------
-- Colour of the week (a special poll kind; members can change their pick)
-- ---------------------------------------------------------------------
create function public.colour_week()
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_day date := public.community_day();
  v_week_end date := v_day - extract(dow from v_day)::integer + 7; -- next Sunday
  v_tz text := coalesce((select timezone from public.community_settings where id = 1), 'Africa/Lagos');
  r record;
  v_winner uuid;
  v_slug text;
  v_poll uuid;
begin
  perform public.poll_advance();

  -- Resolve finished weeks: winner tints the universe, its voters earn Universe Painter.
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

  select id into v_poll from public.polls
   where kind = 'colour_of_week' and status = 'live' order by closes_at desc limit 1;
  if v_poll is null then
    insert into public.polls (kind, title, description, status, opens_at, closes_at)
    values ('colour_of_week', 'Colour of the week · ' || to_char(v_week_end, 'DD Mon'),
            'The winner lights the universe next week.', 'live', now(),
            (v_week_end::timestamp at time zone v_tz))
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

create function public.cast_colour_vote(p_option uuid)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_poll uuid;
begin
  if v_uid is null then
    raise exception 'Log in first' using errcode = '28000';
  end if;
  select o.poll_id into v_poll from public.poll_options o join public.polls p on p.id = o.poll_id
   where o.id = p_option and p.kind = 'colour_of_week' and p.status = 'live' and p.closes_at > now();
  if v_poll is null then
    raise exception 'This week''s colour vote has closed' using errcode = 'P0001';
  end if;
  insert into public.poll_votes (poll_id, member_id, option_id) values (v_poll, v_uid, p_option)
  on conflict (poll_id, member_id) do update set option_id = excluded.option_id, created_at = now();
  return jsonb_build_object('ok', true);
end;
$$;

-- Admins manage fan-project ballots; the weekly colour vote runs itself.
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
      'total', (select count(*) from public.poll_votes v where v.poll_id = p.id),
      'options', (select jsonb_agg(jsonb_build_object('id', o.id, 'label', o.label, 'sub', o.sub, 'image_path', o.image_path,
                                                      'votes', (select count(*) from public.poll_votes v where v.option_id = o.id))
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

-- ---------------------------------------------------------------------
-- Community feed ("While you were away")
-- ---------------------------------------------------------------------
create function public.home_feed()
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('type', e.type, 'payload', e.payload, 'at', e.created_at,
                                               'nickname', p.nickname) order by e.created_at desc), '[]'::jsonb)
    from (select * from public.activity_events where is_public order by created_at desc limit 12) e
    left join public.profiles p on p.id = e.member_id
$$;

-- ---------------------------------------------------------------------
-- Profile page data
-- ---------------------------------------------------------------------
create function public.my_profile()
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_borahae integer;
  v_votes integer;
  v_trivia_streak integer;
begin
  if v_uid is null then
    return null;
  end if;
  select coalesce(borahae_total, 0) into v_borahae from public.member_counters where member_id = v_uid;
  v_borahae := coalesce(v_borahae, 0);
  select count(*) into v_votes from public.match_votes where member_id = v_uid;
  v_trivia_streak := public.trivia_streak(v_uid);

  return jsonb_build_object(
    'card', (select to_jsonb(c) - 'member_id' - 'updated_at' from public.photocard_settings c where c.member_id = v_uid),
    'unlocks', coalesce((select jsonb_agg(unlockable_slug) from public.member_unlocks where member_id = v_uid), '[]'::jsonb),
    'unlockables', (select jsonb_agg(jsonb_build_object('slug', slug, 'kind', kind, 'name', name, 'hint', unlock_hint) order by kind, sort_order) from public.unlockables),
    'badges', (select jsonb_agg(jsonb_build_object(
                  'slug', b.slug, 'name', b.name, 'how', b.how_to_earn,
                  'earned', mb.earned_at is not null, 'earned_at', mb.earned_at,
                  'progress', case b.slug
                                when 'song-warrior' then least(v_votes, 50) || '/50'
                                when 'streak-starter' then least(v_trivia_streak, 7) || '/7'
                                when 'borahae-bringer' then least(v_borahae, 100) || '/100'
                                else null end) order by b.sort_order)
                 from public.badges b
                 left join public.member_badges mb on mb.badge_slug = b.slug and mb.member_id = v_uid),
    'stats', jsonb_build_object(
      'song_votes', v_votes,
      'top_song', (select jsonb_build_object('title', s.title, 'count', count(*))
                     from public.match_votes v join public.tournament_songs s on s.id = v.song_id
                    where v.member_id = v_uid group by s.title order by count(*) desc, s.title limit 1),
      'trivia_answers', (select count(*) from public.trivia_answers a join public.trivia_attempts t on t.id = a.attempt_id
                          where t.member_id = v_uid and t.scored),
      'trivia_accuracy', (select case when count(*) = 0 then null else round(100.0 * count(*) filter (where a.is_correct) / count(*))::int end
                            from public.trivia_answers a join public.trivia_attempts t on t.id = a.attempt_id
                           where t.member_id = v_uid and t.scored),
      'trivia_best_category', (select c.name from public.trivia_answers a
                                 join public.trivia_attempts t on t.id = a.attempt_id
                                 join public.trivia_questions q on q.id = a.question_id
                                 join public.categories c on c.id = q.category_id
                                where t.member_id = v_uid and t.scored
                                group by c.name having count(*) >= 3
                                order by avg(case when a.is_correct then 1 else 0 end) desc, count(*) desc limit 1),
      'borahae', v_borahae,
      -- Rank among all members (those who never sent one count as 0).
      'borahae_top_pct', (select case when v_borahae = 0 then null
                                      else greatest(1, ceil(100.0 * ((select count(*) from public.member_counters where borahae_total > v_borahae) + 1)
                                                        / greatest((select count(*) from public.profiles), 1)))::int end),
      'polls_voted', (select count(*) from public.poll_votes v join public.polls p on p.id = v.poll_id
                       where v.member_id = v_uid and p.kind = 'standard'),
      'trivia_streak', v_trivia_streak,
      'trivia_best', coalesce((select best_count from public.streaks where member_id = v_uid and kind = 'trivia'), 0)
    ),
    'history', coalesce((select jsonb_agg(jsonb_build_object('type', type, 'payload', payload, 'at', created_at) order by created_at desc)
                           from (select * from public.activity_events where member_id = v_uid order by created_at desc limit 20) h), '[]'::jsonb),
    'completion', (select jsonb_build_object(
                      'done', p.profile_completed_at is not null,
                      'bias', p.bias is not null, 'wrecker', p.wrecker is not null,
                      'card_saved', c.saved_at is not null, 'avatar', p.avatar_path is not null)
                     from public.profiles p join public.photocard_settings c on c.member_id = p.id where p.id = v_uid)
  );
end;
$$;

-- =====================================================================
-- Privileges
-- =====================================================================
revoke all on function public.update_profile(jsonb) from public, anon;
revoke all on function public.save_photocard(jsonb) from public, anon;
revoke all on function public.send_borahae(integer) from public, anon;
revoke all on function public.complete_ot7() from public, anon;
revoke all on function public.fan_zone_state() from public, anon;
revoke all on function public.colour_week() from public, anon;
revoke all on function public.cast_colour_vote(uuid) from public, anon;
revoke all on function public.my_profile() from public, anon;
grant execute on function public.update_profile(jsonb) to authenticated;
grant execute on function public.save_photocard(jsonb) to authenticated;
grant execute on function public.send_borahae(integer) to authenticated;
grant execute on function public.complete_ot7() to authenticated;
grant execute on function public.fan_zone_state() to authenticated;
grant execute on function public.colour_week() to authenticated;
grant execute on function public.cast_colour_vote(uuid) to authenticated;
grant execute on function public.my_profile() to authenticated;
grant execute on function public.home_feed() to anon, authenticated;
