-- =====================================================================
-- Army Universe · Scope 3 · Daily Trivia (PRD §7)
-- Question bank, daily sets (scheduled or auto-drawn), server-timed
-- attempts (answers never reach the browser early), streak bracelet,
-- weekly chart, Stardust, badges and unlocks.
-- =====================================================================

create table public.trivia_questions (
  id uuid primary key default gen_random_uuid(),
  difficulty smallint not null check (difficulty between 1 and 3),
  category_id uuid references public.categories (id) on delete restrict,
  text text not null check (char_length(trim(text)) between 5 and 160),
  options text[] not null check (array_length(options, 1) = 4),
  answer_index smallint not null check (answer_index between 0 and 3),
  explanation text not null default '' check (char_length(explanation) <= 240),
  image_path text check (image_path is null or image_path ~ '^questions/[A-Za-z0-9._-]{1,100}$'),
  image_alt text not null default '' check (char_length(image_alt) <= 140),
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index trivia_questions_pick_idx on public.trivia_questions (difficulty, status);
create trigger trivia_questions_touch before update on public.trivia_questions
  for each row execute function public.touch_updated_at();

create table public.trivia_daily_sets (
  community_day date not null,
  difficulty smallint not null check (difficulty between 1 and 3),
  question_ids uuid[] not null check (array_length(question_ids, 1) = 5),
  source text not null default 'scheduled' check (source in ('scheduled', 'auto')),
  paused boolean not null default false,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (community_day, difficulty)
);

create table public.trivia_attempts (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.profiles (id) on delete cascade,
  community_day date not null,
  difficulty smallint not null check (difficulty between 1 and 3),
  scored boolean not null,
  question_ids uuid[] not null,
  current_index smallint not null default 0,
  question_started_at timestamptz not null default now(),
  score integer not null default 0,
  correct smallint not null default 0,
  stardust_awarded integer not null default 0,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  unique (member_id, community_day, difficulty)
);
create unique index trivia_one_scored_per_day on public.trivia_attempts (member_id, community_day) where scored;
create index trivia_attempts_week_idx on public.trivia_attempts (community_day) where scored and finished_at is not null;

create table public.trivia_answers (
  attempt_id uuid not null references public.trivia_attempts (id) on delete cascade,
  q_index smallint not null check (q_index between 0 and 4),
  question_id uuid not null references public.trivia_questions (id) on delete restrict,
  picked smallint check (picked between 0 and 3),
  is_correct boolean not null,
  points integer not null default 0,
  ms_elapsed integer not null,
  answered_at timestamptz not null default now(),
  primary key (attempt_id, q_index)
);
create index trivia_answers_question_idx on public.trivia_answers (question_id);

-- ---------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------
create function public.trivia_level_points(p_difficulty smallint)
returns integer language sql immutable as $$
  select case p_difficulty when 1 then 10 when 2 then 20 else 30 end
$$;

-- Today's (or any day's) set for a level: the scheduled one, or an
-- automatic draw of 5 published questions not used in the last 30 days.
create function public.trivia_get_set(p_day date, p_difficulty smallint)
returns public.trivia_daily_sets
language plpgsql security definer
set search_path = ''
as $$
declare
  s public.trivia_daily_sets%rowtype;
  v_ids uuid[];
begin
  select * into s from public.trivia_daily_sets where community_day = p_day and difficulty = p_difficulty;
  if found then
    return s;
  end if;

  select array_agg(id) into v_ids from (
    select q.id from public.trivia_questions q
     where q.difficulty = p_difficulty and q.status = 'published'
     order by
       (exists (select 1 from public.trivia_daily_sets ds
                 where ds.community_day > p_day - 30 and ds.community_day < p_day
                   and q.id = any (ds.question_ids))),
       random()
     limit 5
  ) x;

  if coalesce(array_length(v_ids, 1), 0) < 5 then
    raise exception 'Not enough published questions for this level yet' using errcode = 'P0001';
  end if;

  insert into public.trivia_daily_sets (community_day, difficulty, question_ids, source)
  values (p_day, p_difficulty, v_ids, 'auto')
  on conflict do nothing;
  select * into s from public.trivia_daily_sets where community_day = p_day and difficulty = p_difficulty;
  return s;
end;
$$;

-- Effective trivia streak (0 if broken).
create function public.trivia_streak(p_member uuid)
returns integer language sql stable security definer set search_path = '' as $$
  select coalesce((select case when last_day >= public.community_day() - 1 then current_count else 0 end
                     from public.streaks where member_id = p_member and kind = 'trivia'), 0)
$$;

-- The member-facing view of an attempt: never includes the answer to the
-- current (unanswered) question.
create function public.trivia_attempt_view(p_attempt uuid)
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
  select * into a from public.trivia_attempts where id = p_attempt;
  if a.finished_at is null then
    select * into q from public.trivia_questions where id = a.question_ids[a.current_index + 1];
    v_answered := exists (select 1 from public.trivia_answers where attempt_id = a.id and q_index = a.current_index);
    v_elapsed := extract(epoch from now() - a.question_started_at);
  end if;

  return jsonb_build_object(
    'id', a.id,
    'difficulty', a.difficulty,
    'scored', a.scored,
    'finished', a.finished_at is not null,
    'index', a.current_index,
    'score', a.score,
    'correct', a.correct,
    'stardust', a.stardust_awarded,
    'history', coalesce((select jsonb_agg(ans.is_correct order by ans.q_index) from public.trivia_answers ans where ans.attempt_id = a.id), '[]'::jsonb),
    'question', case when a.finished_at is null then jsonb_build_object(
        'text', q.text, 'options', to_jsonb(q.options),
        'image_path', q.image_path, 'image_alt', q.image_alt,
        'time_left', greatest(0, 15 - v_elapsed)) end,
    'result', case when v_answered then (
        select jsonb_build_object('picked', ans.picked, 'is_correct', ans.is_correct, 'points', ans.points,
                                  'answer_index', q.answer_index, 'explanation', q.explanation)
          from public.trivia_answers ans where ans.attempt_id = a.id and ans.q_index = a.current_index) end
  );
end;
$$;

-- ---------------------------------------------------------------------
-- Member: start, answer, next, today
-- ---------------------------------------------------------------------
create function public.trivia_start(p_difficulty smallint)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_day date := public.community_day();
  s public.trivia_daily_sets%rowtype;
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'Log in to play' using errcode = '28000';
  end if;
  if p_difficulty not between 1 and 3 then
    raise exception 'Unknown level' using errcode = 'P0001';
  end if;

  select id into v_id from public.trivia_attempts where member_id = v_uid and community_day = v_day and difficulty = p_difficulty;
  if found then
    return public.trivia_attempt_view(v_id); -- resume (refresh-safe)
  end if;

  s := public.trivia_get_set(v_day, p_difficulty);
  if s.paused then
    raise exception 'Today''s quiz is paused. Back soon.' using errcode = 'P0001';
  end if;

  insert into public.trivia_attempts (member_id, community_day, difficulty, scored, question_ids)
  values (v_uid, v_day, p_difficulty,
          not exists (select 1 from public.trivia_attempts where member_id = v_uid and community_day = v_day and scored),
          s.question_ids)
  returning id into v_id;

  return public.trivia_attempt_view(v_id);
end;
$$;

create function public.trivia_answer(p_attempt uuid, p_pick smallint)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  a public.trivia_attempts%rowtype;
  q public.trivia_questions%rowtype;
  v_ms integer;
  v_ok boolean;
  v_points integer := 0;
  v_pick smallint := p_pick;
begin
  select * into a from public.trivia_attempts where id = p_attempt and member_id = v_uid for update;
  if not found then
    raise exception 'Attempt not found' using errcode = 'P0002';
  end if;
  if a.finished_at is not null then
    raise exception 'This set is finished' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.trivia_answers where attempt_id = a.id and q_index = a.current_index) then
    return public.trivia_attempt_view(a.id); -- already answered (double tap)
  end if;

  select * into q from public.trivia_questions where id = a.question_ids[a.current_index + 1];
  v_ms := (extract(epoch from now() - a.question_started_at) * 1000)::integer;
  if v_ms > 15500 then
    v_pick := null; -- too late: counts as a timeout
  end if;
  v_ok := v_pick is not null and v_pick = q.answer_index;
  if v_ok then
    v_points := public.trivia_level_points(a.difficulty) + greatest(0, 15 - ceil(v_ms / 1000.0)::integer);
  end if;

  insert into public.trivia_answers (attempt_id, q_index, question_id, picked, is_correct, points, ms_elapsed)
  values (a.id, a.current_index, q.id, v_pick, v_ok, v_points, v_ms);
  update public.trivia_attempts
     set score = score + v_points, correct = correct + (case when v_ok then 1 else 0 end)
   where id = a.id;

  return public.trivia_attempt_view(a.id);
end;
$$;

create function public.trivia_next(p_attempt uuid)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_day date := public.community_day();
  a public.trivia_attempts%rowtype;
  v_last date;
  v_cur integer;
  v_award integer := 0;
  v_i integer;
begin
  select * into a from public.trivia_attempts where id = p_attempt and member_id = v_uid for update;
  if not found then
    raise exception 'Attempt not found' using errcode = 'P0002';
  end if;
  if a.finished_at is not null then
    return public.trivia_attempt_view(a.id);
  end if;
  if not exists (select 1 from public.trivia_answers where attempt_id = a.id and q_index = a.current_index) then
    raise exception 'Answer the question first' using errcode = 'P0001';
  end if;

  if a.current_index < 4 then
    update public.trivia_attempts set current_index = current_index + 1, question_started_at = now() where id = a.id;
    return public.trivia_attempt_view(a.id);
  end if;

  -- Finished.
  update public.trivia_attempts set finished_at = now() where id = a.id;

  if a.scored then
    v_award := public.award_stardust(v_uid, 'trivia_complete', a.community_day::text);
    for v_i in 0..4 loop
      if exists (select 1 from public.trivia_answers where attempt_id = a.id and q_index = v_i and is_correct) then
        v_award := v_award + public.award_stardust(v_uid, 'trivia_correct', a.community_day::text || ':' || v_i);
      end if;
    end loop;
    update public.trivia_attempts set stardust_awarded = v_award where id = a.id;

    -- Bracelet streak (consecutive days with a scored set).
    select last_day, current_count into v_last, v_cur from public.streaks where member_id = v_uid and kind = 'trivia' for update;
    if not found then
      v_cur := 1;
      insert into public.streaks (member_id, kind, current_count, best_count, last_day) values (v_uid, 'trivia', 1, 1, a.community_day);
    elsif v_last < a.community_day then
      v_cur := case when v_last = a.community_day - 1 then v_cur + 1 else 1 end;
      update public.streaks set current_count = v_cur, best_count = greatest(best_count, v_cur), last_day = a.community_day
       where member_id = v_uid and kind = 'trivia';
    end if;

    if v_cur >= 7 then
      insert into public.member_badges (member_id, badge_slug) values (v_uid, 'streak-starter') on conflict do nothing;
      insert into public.member_unlocks (member_id, unlockable_slug, source) values (v_uid, 'effect-halo', 'streak') on conflict do nothing;
    end if;
    if v_cur >= 30 then
      insert into public.member_unlocks (member_id, unlockable_slug, source) values (v_uid, 'charm-moon', 'streak') on conflict do nothing;
    end if;
    if a.difficulty = 3 and (select correct from public.trivia_attempts where id = a.id) = 5 then
      insert into public.member_badges (member_id, badge_slug) values (v_uid, 'golden-army') on conflict do nothing;
    end if;

    insert into public.activity_events (member_id, type, payload, is_public)
    values (v_uid, 'trivia_set', jsonb_build_object(
      'difficulty', a.difficulty, 'correct', (select correct from public.trivia_attempts where id = a.id),
      'streak', v_cur), false);
  end if;

  return public.trivia_attempt_view(a.id) || jsonb_build_object('streak', public.trivia_streak(v_uid));
end;
$$;

-- Everything the Trivia page needs on load.
create function public.trivia_today()
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_day date := public.community_day();
  v_week date := v_day - extract(dow from v_day)::integer; -- weeks start Sunday
  v_active uuid;
begin
  select id into v_active from public.trivia_attempts
   where member_id = v_uid and community_day = v_day and finished_at is null
   order by started_at desc limit 1;

  return jsonb_build_object(
    'day', v_day,
    'streak', case when v_uid is null then 0 else public.trivia_streak(v_uid) end,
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
        select a.member_id,
               sum(a.score) as pts,
               sum(a.score) filter (where a.community_day < v_day) as pts_before
          from public.trivia_attempts a
         where a.scored and a.finished_at is not null and a.community_day >= v_week and a.community_day <= v_day
         group by a.member_id
      ), ranked as (
        select t.*, rank() over (order by t.pts desc) as rnk,
               case when t.pts_before is null then null
                    else rank() over (order by coalesce(t.pts_before, 0) desc) end as rnk_before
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

-- ---------------------------------------------------------------------
-- Admin: schedule, pause, bank stats
-- ---------------------------------------------------------------------
create function public.trivia_schedule_set(p_day date, p_difficulty smallint, p_ids uuid[])
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only admins can do that' using errcode = '42501';
  end if;
  if p_day <= public.community_day() then
    raise exception 'Today''s and past sets are locked' using errcode = 'P0001';
  end if;
  if p_ids is null then
    delete from public.trivia_daily_sets where community_day = p_day and difficulty = p_difficulty;
  else
    if array_length(p_ids, 1) <> 5 or (select count(distinct x) from unnest(p_ids) x) <> 5 then
      raise exception 'Pick exactly 5 different questions' using errcode = 'P0001';
    end if;
    if (select count(*) from public.trivia_questions where id = any (p_ids) and difficulty = p_difficulty and status = 'published') <> 5 then
      raise exception 'All 5 must be published questions of this level' using errcode = 'P0001';
    end if;
    insert into public.trivia_daily_sets (community_day, difficulty, question_ids, source, created_by)
    values (p_day, p_difficulty, p_ids, 'scheduled', auth.uid())
    on conflict (community_day, difficulty) do update
      set question_ids = excluded.question_ids, source = 'scheduled', created_by = excluded.created_by, created_at = now();
  end if;
  insert into public.admin_actions_log (admin_id, action, entity_type, entity_id, details)
  values (auth.uid(), case when p_ids is null then 'unschedule' else 'schedule' end, 'trivia_day', p_day::text,
          jsonb_build_object('difficulty', p_difficulty));
end;
$$;

create function public.trivia_set_paused(p_paused boolean)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_day date := public.community_day();
  d smallint;
begin
  if not public.is_admin() then
    raise exception 'Only admins can do that' using errcode = '42501';
  end if;
  for d in 1..3 loop
    begin
      perform public.trivia_get_set(v_day, d); -- make sure today's sets exist
    exception when others then null;            -- a level without enough questions
    end;
  end loop;
  update public.trivia_daily_sets set paused = p_paused where community_day = v_day;
  insert into public.admin_actions_log (admin_id, action, entity_type, entity_id)
  values (auth.uid(), case when p_paused then 'pause' else 'resume' end, 'trivia_day', v_day::text);
end;
$$;

-- Question stats for the bank: times used + % answered correctly.
create function public.trivia_question_stats()
returns table (question_id uuid, times_used integer, answers integer, pct_correct integer, last_used date)
language sql stable security definer
set search_path = ''
as $$
  select q.id,
         (select count(*)::int from public.trivia_daily_sets s where q.id = any (s.question_ids)),
         (select count(*)::int from public.trivia_answers a where a.question_id = q.id),
         (select case when count(*) = 0 then null else round(100.0 * count(*) filter (where is_correct) / count(*))::int end
            from public.trivia_answers a where a.question_id = q.id),
         (select max(community_day) from public.trivia_daily_sets s where q.id = any (s.question_ids))
    from public.trivia_questions q
   where public.is_admin()
$$;

-- =====================================================================
-- Privileges + RLS
-- =====================================================================
revoke all on function public.trivia_get_set(date, smallint) from public, anon, authenticated;
revoke all on function public.trivia_attempt_view(uuid) from public, anon, authenticated;
revoke all on function public.trivia_streak(uuid) from public, anon, authenticated;
revoke all on function public.trivia_start(smallint) from public, anon;
revoke all on function public.trivia_answer(uuid, smallint) from public, anon;
revoke all on function public.trivia_next(uuid) from public, anon;
revoke all on function public.trivia_schedule_set(date, smallint, uuid[]) from public, anon;
revoke all on function public.trivia_set_paused(boolean) from public, anon;
revoke all on function public.trivia_question_stats() from public, anon;
grant execute on function public.trivia_start(smallint) to authenticated;
grant execute on function public.trivia_answer(uuid, smallint) to authenticated;
grant execute on function public.trivia_next(uuid) to authenticated;
grant execute on function public.trivia_today() to anon, authenticated;
grant execute on function public.trivia_schedule_set(date, smallint, uuid[]) to authenticated;
grant execute on function public.trivia_set_paused(boolean) to authenticated;
grant execute on function public.trivia_question_stats() to authenticated;

alter table public.trivia_questions  enable row level security;
alter table public.trivia_daily_sets enable row level security;
alter table public.trivia_attempts   enable row level security;
alter table public.trivia_answers    enable row level security;

-- The bank (with answers) is admin-only. Members get questions one at a
-- time through trivia_attempt_view.
grant select, insert, update, delete on public.trivia_questions to authenticated;
create policy "admins manage questions" on public.trivia_questions for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
grant select on public.trivia_daily_sets to authenticated;
create policy "admins read sets" on public.trivia_daily_sets for select to authenticated
  using ((select public.is_admin()));
grant select on public.trivia_attempts, public.trivia_answers to authenticated;
create policy "own attempts" on public.trivia_attempts for select to authenticated
  using (member_id = (select auth.uid()) or (select public.is_admin()));
create policy "own answers" on public.trivia_answers for select to authenticated
  using (exists (select 1 from public.trivia_attempts a where a.id = attempt_id
                  and (a.member_id = (select auth.uid()) or (select public.is_admin()))));

-- =====================================================================
-- Starter bank (from the design): 5 published questions per level.
-- =====================================================================
insert into public.trivia_questions (difficulty, category_id, text, options, answer_index, explanation, status) values
  (1, (select id from public.categories where name = 'Fandom lore'), 'What is the name of BTS’s official fandom?', array['Purple Ocean', 'ARMY', 'Bangtan Club', 'Universe'], 1, 'ARMY stands for “Adorable Representative M.C. for Youth”.', 'published'),
  (1, (select id from public.categories where name = 'Firsts & records'), 'Which song became BTS’s first No. 1 on the Billboard Hot 100?', array['Butter', 'Boy With Luv', 'Dynamite', 'Life Goes On'], 2, 'Dynamite debuted at No. 1 on the Hot 100 in September 2020.', 'published'),
  (1, (select id from public.categories where name = 'Fandom lore'), 'What does “Borahae” mean?', array['I purple you', 'See you tomorrow', 'Let’s dance', 'Thank you, ARMY'], 0, 'Purple is the last colour of the rainbow: it means trusting and loving each other for a long time.', 'published'),
  (1, (select id from public.categories where name = 'Firsts & records'), 'On what date did BTS debut?', array['June 13, 2013', 'July 9, 2013', 'June 13, 2014', 'March 1, 2013'], 0, 'BTS debuted on June 13, 2013, the date ARMY celebrates every year at Festa.', 'published'),
  (1, (select id from public.categories where name = 'Members'), 'Who is the leader of BTS?', array['Jin', 'SUGA', 'j-hope', 'RM'], 3, 'RM has led the group since debut.', 'published'),
  (2, (select id from public.categories where name = 'Eras & albums'), 'What was BTS’s debut song?', array['We Are Bulletproof Pt.2', 'Danger', 'No More Dream', 'N.O'], 2, 'No More Dream was the title track of 2 Cool 4 Skool (2013).', 'published'),
  (2, (select id from public.categories where name = 'Members'), 'Which member coined the phrase “Borahae”?', array['Jimin', 'V', 'Jung Kook', 'RM'], 1, 'V first said it at a 2016 fan meeting.', 'published'),
  (2, (select id from public.categories where name = 'Eras & albums'), '“Spring Day” was released on which album?', array['Wings', 'Love Yourself: Her', 'You Never Walk Alone', 'BE'], 2, 'Spring Day was the lead single of You Never Walk Alone (2017).', 'published'),
  (2, (select id from public.categories where name = 'Fandom lore'), 'What does ARMY stand for?', array['Adorable Representative M.C. for Youth', 'All Rise, My Youth', 'Always Remember My Youth', 'A Real Music Youth'], 0, 'The name was announced in July 2013.', 'published'),
  (2, (select id from public.categories where name = 'Fandom lore'), 'What is BTS’s yearly anniversary celebration called?', array['Muster', 'Festa', 'Run BTS', 'Bangtan Bomb'], 1, 'Festa runs in the weeks before the June 13 anniversary.', 'published'),
  (3, (select id from public.categories where name = 'Firsts & records'), 'What does “Bangtan Sonyeondan” translate to?', array['Beyond The Scene', 'Bulletproof Boy Scouts', 'Brave Teen Spirits', 'Boys of Tomorrow'], 1, 'They protect youth from prejudice, like a bulletproof vest.', 'published'),
  (3, (select id from public.categories where name = 'Eras & albums'), 'Which album had “Life Goes On” as its lead single?', array['Map of the Soul: 7', 'Proof', 'BE', 'Butter'], 2, 'BE was released in November 2020.', 'published'),
  (3, (select id from public.categories where name = 'Eras & albums'), '“Blood Sweat & Tears” was the lead single of which album?', array['Wings', 'Love Yourself: Tear', 'Dark & Wild', 'Skool Luv Affair'], 0, 'Wings (2016) was their second full-length album.', 'published'),
  (3, (select id from public.categories where name = 'Firsts & records'), 'Which 2021 song was a collaboration with Coldplay?', array['Permission to Dance', 'My Universe', 'Butter', 'Yet To Come'], 1, 'My Universe debuted at No. 1 on the Billboard Hot 100.', 'published'),
  (3, (select id from public.categories where name = 'Eras & albums'), 'Which 2018 album completed the Love Yourself series?', array['Love Yourself: Her', 'Love Yourself: Tear', 'Love Yourself: Answer', 'Map of the Soul: Persona'], 2, 'Answer was a repackage that closed the series.', 'published');
