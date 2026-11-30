-- =====================================================================
-- Army Universe · Scope 4 · Sealed Polls (PRD §8)
-- One final, private vote per member per poll. Members only ever see
-- that their vote counted; admins see totals and who voted, but no one
-- (not even admins) can read which option an individual picked.
-- =====================================================================

create table public.polls (
  id uuid primary key default gen_random_uuid(),
  kind text not null default 'standard' check (kind in ('standard', 'colour_of_week')),
  title text not null check (char_length(trim(title)) between 5 and 120),
  description text not null default '' check (char_length(description) <= 240),
  category_id uuid references public.categories (id) on delete restrict,
  cover_image_path text check (cover_image_path is null or cover_image_path ~ '^polls/[A-Za-z0-9._-]{1,100}$'),
  cover_image_alt text not null default '' check (char_length(cover_image_alt) <= 140),
  status public.content_status not null default 'draft',
  opens_at timestamptz,
  closes_at timestamptz not null,
  announced_option uuid,
  announced_at timestamptz,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (opens_at is null or opens_at < closes_at)
);
create index polls_status_idx on public.polls (status, closes_at);
create trigger polls_touch before update on public.polls
  for each row execute function public.touch_updated_at();

create table public.poll_options (
  id uuid primary key default gen_random_uuid(),
  poll_id uuid not null references public.polls (id) on delete cascade,
  position smallint not null check (position between 0 and 5),
  label text not null check (char_length(trim(label)) between 1 and 60),
  sub text not null default '' check (char_length(sub) <= 80),
  image_path text check (image_path is null or image_path ~ '^polls/[A-Za-z0-9._-]{1,100}$'),
  unique (poll_id, position)
);
alter table public.polls
  add constraint polls_announced_option_fkey foreign key (announced_option) references public.poll_options (id) on delete set null;

create table public.poll_votes (
  poll_id uuid not null references public.polls (id) on delete cascade,
  member_id uuid not null references public.profiles (id) on delete cascade,
  option_id uuid not null references public.poll_options (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (poll_id, member_id)
);
create index poll_votes_option_idx on public.poll_votes (option_id);

-- ---------------------------------------------------------------------
-- Lifecycle: scheduled → live at opens_at, live → closed at closes_at.
-- ---------------------------------------------------------------------
create function public.poll_advance()
returns void
language sql security definer
set search_path = ''
as $$
  update public.polls set status = 'live'
   where status = 'scheduled' and opens_at <= now() and closes_at > now();
  update public.polls set status = 'closed'
   where status in ('live', 'scheduled') and closes_at <= now();
$$;

-- Member view: open ballots + recently decided ones. Never any counts,
-- never which option you picked: only whether you voted.
create function public.polls_board()
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  perform public.poll_advance();
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', p.id, 'kind', p.kind, 'title', p.title, 'description', p.description,
      'category', (select name from public.categories where id = p.category_id),
      'cover_image_path', p.cover_image_path, 'cover_image_alt', p.cover_image_alt,
      'status', p.status, 'closes_at', p.closes_at,
      'raised_by', (select nickname from public.profiles where id = p.created_by),
      'voted', exists (select 1 from public.poll_votes v where v.poll_id = p.id and v.member_id = v_uid),
      'announced', (select label from public.poll_options o where o.id = p.announced_option),
      'options', (select jsonb_agg(jsonb_build_object('id', o.id, 'label', o.label, 'sub', o.sub, 'image_path', o.image_path) order by o.position)
                    from public.poll_options o where o.poll_id = p.id)
    ) order by case when p.status in ('live', 'paused') then 0 else 1 end, p.closes_at)
    from public.polls p
    where p.kind = 'standard'
      and (p.status in ('live', 'paused')
           or (p.status = 'closed' and p.announced_option is not null and p.announced_at > now() - interval '14 days'))
  ), '[]'::jsonb);
end;
$$;

create function public.cast_poll_vote(p_poll uuid, p_option uuid)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  p public.polls%rowtype;
  v_awarded integer;
  v_open integer;
  v_mine integer;
begin
  if v_uid is null then
    raise exception 'Log in to vote' using errcode = '28000';
  end if;
  perform public.poll_advance();
  select * into p from public.polls where id = p_poll;
  if not found then
    raise exception 'Ballot not found' using errcode = 'P0002';
  end if;
  if p.status = 'paused' then
    raise exception 'This ballot is paused. Back soon.' using errcode = 'P0001';
  end if;
  if p.status <> 'live' or now() >= p.closes_at then
    raise exception 'This ballot has closed' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.poll_options where id = p_option and poll_id = p_poll) then
    raise exception 'That answer isn''t on this ballot' using errcode = 'P0001';
  end if;

  insert into public.poll_votes (poll_id, member_id, option_id) values (p_poll, v_uid, p_option)
  on conflict (poll_id, member_id) do nothing;
  if not found then
    raise exception 'You already sealed this ballot' using errcode = 'P0001';
  end if;

  if p.kind = 'standard' then
    v_awarded := public.award_stardust(v_uid, 'vote_poll', p_poll::text);
    insert into public.activity_events (member_id, type, payload, is_public)
    values (v_uid, 'poll_vote', jsonb_build_object('title', p.title), false);

    -- Purple Ocean: sealed every ballot that is open right now.
    select count(*) into v_open from public.polls where kind = 'standard' and status = 'live';
    select count(*) into v_mine from public.polls pp
      join public.poll_votes vv on vv.poll_id = pp.id and vv.member_id = v_uid
     where pp.kind = 'standard' and pp.status = 'live';
    if v_open > 0 and v_mine = v_open then
      insert into public.member_badges (member_id, badge_slug) values (v_uid, 'purple-ocean') on conflict do nothing;
    end if;
  end if;

  return jsonb_build_object('awarded', coalesce(v_awarded, 0));
end;
$$;

-- ---------------------------------------------------------------------
-- Admin
-- ---------------------------------------------------------------------
-- Create or edit a poll. Options can only change before anyone votes.
create function public.save_poll(p jsonb)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_id uuid := nullif(p ->> 'id', '')::uuid;
  v_status public.content_status;
  v_opts jsonb := coalesce(p -> 'options', '[]'::jsonb);
  v_votes integer := 0;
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
      opens_at = nullif(p ->> 'opens_at', '')::timestamptz,
      closes_at = (p ->> 'closes_at')::timestamptz
    where id = v_id;
  else
    insert into public.polls (kind, title, description, category_id, cover_image_path, cover_image_alt, opens_at, closes_at, created_by)
    values (coalesce(p ->> 'kind', 'standard'), trim(p ->> 'title'), coalesce(p ->> 'description', ''),
            nullif(p ->> 'category_id', '')::uuid, nullif(p ->> 'cover_image_path', ''), coalesce(p ->> 'cover_image_alt', ''),
            nullif(p ->> 'opens_at', '')::timestamptz, (p ->> 'closes_at')::timestamptz, auth.uid())
    returning id into v_id;
  end if;

  if v_votes = 0 then
    delete from public.poll_options where poll_id = v_id;
    insert into public.poll_options (poll_id, position, label, sub, image_path)
    select v_id, (i - 1)::smallint, trim(o ->> 'label'), coalesce(trim(o ->> 'sub'), ''), nullif(o ->> 'image_path', '')
      from jsonb_array_elements(v_opts) with ordinality as x(o, i);
  end if;

  insert into public.admin_actions_log (admin_id, action, entity_type, entity_id)
  values (auth.uid(), case when p ->> 'id' is null then 'create' else 'update' end, 'poll', v_id::text);
  return v_id;
end;
$$;

create function public.admin_poll_action(p_id uuid, p_action text, p_option uuid default null)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  p public.polls%rowtype;
  v_files jsonb := '[]'::jsonb;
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
      update public.polls
         set status = case when p.opens_at is not null and p.opens_at > now() then 'scheduled'::public.content_status else 'live'::public.content_status end,
             opens_at = case when p.opens_at is null or p.opens_at <= now() then now() else p.opens_at end
       where id = p_id;
    when 'unpublish' then
      if p.status <> 'scheduled' then raise exception 'Only scheduled polls can go back to draft' using errcode = 'P0001'; end if;
      update public.polls set status = 'draft' where id = p_id;
    when 'pause' then
      if p.status <> 'live' then raise exception 'Only open polls can be paused' using errcode = 'P0001'; end if;
      update public.polls set status = 'paused' where id = p_id;
    when 'resume' then
      if p.status <> 'paused' then raise exception 'It isn''t paused' using errcode = 'P0001'; end if;
      update public.polls set status = case when closes_at > now() then 'live'::public.content_status else 'closed'::public.content_status end where id = p_id;
    when 'close' then
      if p.status not in ('live', 'paused') then raise exception 'It isn''t open' using errcode = 'P0001'; end if;
      update public.polls set status = 'closed', closes_at = least(closes_at, now()) where id = p_id;
    when 'reopen' then
      if p.status <> 'closed' then raise exception 'It isn''t closed' using errcode = 'P0001'; end if;
      update public.polls set status = 'live', closes_at = greatest(closes_at, now() + interval '24 hours'),
             announced_option = null, announced_at = null
       where id = p_id;
    when 'announce' then
      if p.status not in ('closed') then raise exception 'Close voting before announcing' using errcode = 'P0001'; end if;
      if not exists (select 1 from public.poll_options where id = p_option and poll_id = p_id) then
        raise exception 'Pick an option from this poll' using errcode = 'P0001';
      end if;
      update public.polls set announced_option = p_option, announced_at = now() where id = p_id;
      insert into public.activity_events (member_id, type, payload, is_public)
      values (null, 'poll_announced', jsonb_build_object('title', p.title,
              'winner', (select label from public.poll_options where id = p_option)), true);
    when 'archive' then
      if p.status in ('live', 'paused') then raise exception 'Close voting before archiving' using errcode = 'P0001'; end if;
      update public.polls set status = 'archived' where id = p_id;
    when 'restore' then
      if p.status <> 'archived' then raise exception 'It isn''t archived' using errcode = 'P0001'; end if;
      update public.polls set status = case when exists (select 1 from public.poll_votes where poll_id = p_id)
                                            then 'closed'::public.content_status else 'draft'::public.content_status end
       where id = p_id;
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

-- Totals + who voted (nicknames only, never their choice).
create function public.admin_polls_overview()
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
  ), '[]'::jsonb);
end;
$$;

-- =====================================================================
-- Privileges + RLS
-- =====================================================================
revoke all on function public.poll_advance() from public, anon, authenticated;
revoke all on function public.cast_poll_vote(uuid, uuid) from public, anon;
revoke all on function public.save_poll(jsonb) from public, anon;
revoke all on function public.admin_poll_action(uuid, text, uuid) from public, anon;
revoke all on function public.admin_polls_overview() from public, anon;
grant execute on function public.polls_board() to authenticated;
grant execute on function public.cast_poll_vote(uuid, uuid) to authenticated;
grant execute on function public.save_poll(jsonb) to authenticated;
grant execute on function public.admin_poll_action(uuid, text, uuid) to authenticated;
grant execute on function public.admin_polls_overview() to authenticated;

alter table public.polls        enable row level security;
alter table public.poll_options enable row level security;
alter table public.poll_votes   enable row level security;
-- Read access goes through the functions above. poll_votes has no grants
-- at all: individual choices are unreadable by anyone through the API.
grant select on public.polls, public.poll_options to authenticated;
create policy "admins read polls" on public.polls for select to authenticated using ((select public.is_admin()));
create policy "admins read options" on public.poll_options for select to authenticated using ((select public.is_admin()));

-- Close polls on time (where pg_cron is available; reads also advance them).
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('polls-advance', '* * * * *', 'select public.poll_advance()');
  end if;
exception when others then
  raise notice 'pg_cron job not created (%); polls still advance on every read and vote.', sqlerrm;
end;
$$;

-- Sample ballots from the design, as drafts: nothing is public until an
-- admin publishes it. Raised by the first admin.
insert into public.polls (title, description, status, opens_at, closes_at, created_by)
select x.title, x.description, 'draft', null, now() + x.days * interval '1 day',
       (select id from public.profiles where role = 'admin' order by created_at limit 1)
  from (values
    ('Which era should our next streaming party celebrate?', 'We’ll build the playlist, watch-along and fan chants around the winning era.', 7),
    ('Pick the theme for December’s fan art challenge', 'The winning theme becomes our banner art for the whole month.', 5),
    ('How should we celebrate Festa next June?', 'Help us plan the Universe’s biggest celebration of the year.', 12)
  ) as x(title, description, days);

insert into public.poll_options (poll_id, position, label, sub)
select p.id, o.pos, o.label, o.sub
  from public.polls p
  join (values
    ('Which era should our next streaming party celebrate?', 0, 'Wings', 'Moody, cinematic, iconic'),
    ('Which era should our next streaming party celebrate?', 1, 'Love Yourself', 'The full trilogy journey'),
    ('Which era should our next streaming party celebrate?', 2, 'Map of the Soul', 'Persona to 7'),
    ('Which era should our next streaming party celebrate?', 3, 'BE', 'Warm, hopeful, cosy'),
    ('Pick the theme for December’s fan art challenge', 0, 'Purple galaxy', 'Stars, planets, oceans of light'),
    ('Pick the theme for December’s fan art challenge', 1, 'Winter snowfall', 'Soft, wintry and nostalgic'),
    ('Pick the theme for December’s fan art challenge', 2, 'Concert night', 'Stage lights and the crowd'),
    ('Pick the theme for December’s fan art challenge', 3, 'Seven stars', 'One star for each member'),
    ('How should we celebrate Festa next June?', 0, 'Global watch party', 'Stream together across time zones'),
    ('How should we celebrate Festa next June?', 1, 'Charity drive', 'Give back in the group’s name'),
    ('How should we celebrate Festa next June?', 2, 'Fan letter book', 'Every member writes a page'),
    ('How should we celebrate Festa next June?', 3, 'Cover dance relay', 'Pass the choreo around the world')
  ) as o(title, pos, label, sub) on o.title = p.title;
