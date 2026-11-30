-- =====================================================================
-- Army Universe · Images (PRD §4.9)
-- Storage buckets for profile pictures and admin content images,
-- plus image columns on profiles and categories.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Buckets. Public read; writes are limited by the policies below.
-- Files are resized in the browser before upload; 2 MB is a hard cap.
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('avatars', 'avatars', true, 2097152, array['image/webp', 'image/jpeg', 'image/png']),
  ('content-images', 'content-images', true, 2097152, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Avatars: each member writes only inside "<their user id>/".
create policy "members read own avatar files" on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "members upload own avatar" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "members update own avatar" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "members delete own avatar" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
-- Moderation: admins can see and remove any profile picture.
create policy "admins manage avatars" on storage.objects for all to authenticated
  using (bucket_id = 'avatars' and (select public.is_admin()))
  with check (bucket_id = 'avatars' and (select public.is_admin()));

-- Content images: admins only.
create policy "admins manage content images" on storage.objects for all to authenticated
  using (bucket_id = 'content-images' and (select public.is_admin()))
  with check (bucket_id = 'content-images' and (select public.is_admin()));

-- ---------------------------------------------------------------------
-- Columns
-- ---------------------------------------------------------------------
alter table public.profiles
  add column avatar_path text
    check (avatar_path is null or avatar_path ~ '^[0-9a-f-]{36}/[A-Za-z0-9._-]{1,80}$');

alter table public.categories
  add column image_path text
    check (image_path is null or image_path ~ '^categories/[A-Za-z0-9._-]{1,100}$'),
  add column image_alt text not null default ''
    check (char_length(image_alt) <= 140);

-- ---------------------------------------------------------------------
-- Set or clear your own profile picture. Returns the previous path so
-- the caller can delete the old file through the Storage API.
-- ---------------------------------------------------------------------
create function public.set_avatar(p_path text)
returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_old text;
begin
  if v_uid is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;
  if p_path is not null then
    if split_part(p_path, '/', 1) <> v_uid::text then
      raise exception 'That picture belongs to someone else' using errcode = '42501';
    end if;
    if not exists (select 1 from storage.objects where bucket_id = 'avatars' and name = p_path) then
      raise exception 'Upload not found' using errcode = 'P0002';
    end if;
  end if;

  select avatar_path into v_old from public.profiles where id = v_uid for update;
  update public.profiles set avatar_path = p_path where id = v_uid;
  if p_path is not null and v_old is null then
    insert into public.activity_events (member_id, type, payload, is_public)
    values (v_uid, 'avatar_added', '{}'::jsonb, false);
  end if;
  return v_old;
end;
$$;

revoke all on function public.set_avatar(text) from public, anon;
grant execute on function public.set_avatar(text) to authenticated;

-- Expose the avatar in the member status payload.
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
    'id', p.id,
    'army_no', p.army_no,
    'nickname', p.nickname,
    'planet', p.planet,
    'bias', p.bias,
    'wrecker', p.wrecker,
    'avatar_path', p.avatar_path,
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
