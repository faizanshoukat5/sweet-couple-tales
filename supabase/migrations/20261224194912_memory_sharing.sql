-- Every memory is shared with your partner unless you turn sharing off for it.
--
--  * memories.shared: true (default) = your partner can see it; false = only you.
--  * The memories table stays private: its rules do not change. The partner gets shared memories, to look at only,
--    from partner_memories(), so nothing new shows anywhere until the app asks for it.
--  * A private memory is also left out of your albums as your partner sees them, and its pictures cannot be opened.
--
-- Needs 20261224193418_shared_albums.sql first.

alter table public.memories add column if not exists shared boolean not null default true;

-- The path in the memory-photos bucket that an album reference points at, or null if it points elsewhere.
create or replace function private.memory_path(ref text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when ref like 'memory-photos/%' then substr(split_part(ref, '?', 1), 15)
    when position('/memory-photos/' in split_part(ref, '?', 1)) > 0 then split_part(split_part(ref, '?', 1), '/memory-photos/', 2)
  end
$$;

-- Is this memory picture of `owner` part of a memory they share, or of one they keep private?
create or replace function private.memory_file_in(owner uuid, path text, want_shared boolean)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.memories m
    cross join lateral unnest(array_append(m.photos, m.cover_photo)) as r(ref)
    where m.user_id = owner and m.shared = want_shared and private.same_file(r.ref, 'memory-photos', path, 'memory-photos'))
$$;

-- A picture that belongs only to private memories must never reach the partner, however it is referred to.
create or replace function private.hidden_file(owner uuid, path text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select path is not null
    and private.memory_file_in(owner, path, false)
    and not private.memory_file_in(owner, path, true)
$$;

-- True when the file is a picture of one of the partner's shared memories.
create or replace function private.shared_memory_file(path text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  other uuid;
begin
  if split_part(path, '/', 1) = (auth.uid())::text then return false; end if;
  other := private.current_partner();
  if other is null or split_part(path, '/', 1) <> other::text then return false; end if;
  return private.memory_file_in(other, path, true);
end $$;

-- as before, but private memories no longer open anything through an album
create or replace function private.shared_album_file(bucket text, path text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  other uuid;
begin
  if split_part(path, '/', 1) = (auth.uid())::text then return false; end if;
  other := private.current_partner();
  if other is null or split_part(path, '/', 1) <> other::text then return false; end if;
  if bucket = 'memory-photos' and private.hidden_file(other, path) then return false; end if;

  return exists (
    select 1 from public.albums a
    where a.user_id = other and (
      private.same_file(a.cover_photo, bucket, path, 'album-photos')
      or exists (
        select 1 from public.album_photos p
        where p.album_id = a.id and private.same_file(p.url, bucket, path, 'album-photos'))
      or exists (
        select 1
        from public.album_memories l
        join public.memories m on m.id = l.memory_id and m.user_id = a.user_id and m.shared
        cross join lateral unnest(array_append(m.photos, m.cover_photo)) as r(ref)
        where l.album_id = a.id and private.same_file(r.ref, bucket, path, 'memory-photos'))
    ));
end $$;

revoke all on function private.memory_path(text) from public, anon;
revoke all on function private.memory_file_in(uuid, text, boolean) from public, anon;
revoke all on function private.hidden_file(uuid, text) from public, anon;
revoke all on function private.shared_memory_file(text) from public, anon;
grant execute on function private.shared_memory_file(text) to authenticated;

drop policy if exists "photos: partner reads shared memory pictures" on storage.objects;
create policy "photos: partner reads shared memory pictures" on storage.objects for select to authenticated
  using (bucket_id = 'memory-photos' and private.shared_memory_file(name));

-- The partner's shared memories. Null when there is no partner.
create or replace function public.partner_memories()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  other uuid := private.current_partner();
begin
  if other is null then return null; end if;

  return jsonb_build_object(
    'partner_id', other,
    'name', (select p.display_name from public.profiles p where p.user_id = other),
    'memories', coalesce((
      select jsonb_agg(jsonb_build_object('id', m.id, 'user_id', m.user_id, 'title', m.title, 'content', m.content,
                                          'memory_date', m.memory_date, 'photos', m.photos, 'cover_photo', m.cover_photo,
                                          'tags', m.tags, 'is_favorite', m.is_favorite, 'created_at', m.created_at)
                       order by m.memory_date desc)
      from public.memories m where m.user_id = other and m.shared), '[]'::jsonb)
  );
end $$;

revoke all on function public.partner_memories() from public, anon;
grant execute on function public.partner_memories() to authenticated;

-- as before, but without private memories, and without their pictures
create or replace function public.partner_albums()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  other uuid := private.current_partner();
begin
  if other is null then return null; end if;

  return jsonb_build_object(
    'partner_id', other,
    'name', (select p.display_name from public.profiles p where p.user_id = other),
    'albums', coalesce((
      select jsonb_agg(jsonb_build_object('id', a.id, 'user_id', a.user_id, 'name', a.name, 'description', a.description,
                                          'cover_photo', case when private.hidden_file(other, private.memory_path(a.cover_photo)) then null else a.cover_photo end,
                                          'created_at', a.created_at) order by a.created_at desc)
      from public.albums a where a.user_id = other), '[]'::jsonb),
    'links', coalesce((
      select jsonb_agg(jsonb_build_object('album_id', l.album_id, 'memory_id', l.memory_id))
      from public.album_memories l
      join public.albums a on a.id = l.album_id and a.user_id = other
      join public.memories m on m.id = l.memory_id and m.user_id = other and m.shared), '[]'::jsonb),
    'photos', coalesce((
      select jsonb_agg(jsonb_build_object('id', p.id, 'album_id', p.album_id, 'url', p.url) order by p.created_at)
      from public.album_photos p
      join public.albums a on a.id = p.album_id and a.user_id = other
      where not private.hidden_file(other, private.memory_path(p.url))), '[]'::jsonb),
    'memories', coalesce((
      select jsonb_agg(jsonb_build_object('id', m.id, 'title', m.title, 'content', m.content, 'memory_date', m.memory_date,
                                          'photos', m.photos, 'cover_photo', m.cover_photo, 'tags', m.tags, 'is_favorite', m.is_favorite))
      from public.memories m
      where m.user_id = other and m.shared and exists (
        select 1 from public.album_memories l
        join public.albums a on a.id = l.album_id and a.user_id = other
        where l.memory_id = m.id)), '[]'::jsonb)
  );
end $$;

revoke all on function public.partner_albums() from public, anon;
grant execute on function public.partner_albums() to authenticated;
