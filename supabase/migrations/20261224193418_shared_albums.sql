-- Albums are shared with your partner, to look at only.
--
--  * The album tables and the memories table stay private: nothing about who can read or change them is altered.
--  * partner_albums() hands the partner your albums, the photos added to them, and only the memories that are in them.
--  * One new storage rule lets the partner open the pictures of those albums, and no other picture.

create schema if not exists private;
grant usage on schema private to authenticated;

-- Your partner: the other person in your newest accepted link, and only if you are also the one in theirs
-- (the same rule as partner_cycle).
create or replace function private.current_partner()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  other uuid;
  back uuid;
begin
  if me is null then return null; end if;

  select case when c.user1_id = me then c.user2_id else c.user1_id end into other
  from public.couples c
  where c.status = 'accepted' and me in (c.user1_id, c.user2_id)
  order by c.created_at desc limit 1;
  if other is null then return null; end if;

  select case when c.user1_id = other then c.user2_id else c.user1_id end into back
  from public.couples c
  where c.status = 'accepted' and other in (c.user1_id, c.user2_id)
  order by c.created_at desc limit 1;
  if back is distinct from me then return null; end if;

  return other;
end $$;

-- Does a saved reference mean this file? It may be a path, 'bucket/path', or an older full web address.
create or replace function private.same_file(ref text, bucket text, path text, bare_bucket text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(
    ref = bucket || '/' || path
    or (bucket = bare_bucket and ref = path)
    or right(split_part(ref, '?', 1), length(bucket) + length(path) + 2) = '/' || bucket || '/' || path,
    false)
$$;

-- True when the file is the partner's own AND is shown in one of the partner's albums.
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
  -- cheap way out first: your own files are covered by the existing rule
  if split_part(path, '/', 1) = (auth.uid())::text then return false; end if;
  other := private.current_partner();
  if other is null or split_part(path, '/', 1) <> other::text then return false; end if;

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
        join public.memories m on m.id = l.memory_id and m.user_id = a.user_id
        cross join lateral unnest(array_append(m.photos, m.cover_photo)) as r(ref)
        where l.album_id = a.id and private.same_file(r.ref, bucket, path, 'memory-photos'))
    ));
end $$;

revoke all on function private.current_partner() from public, anon;
revoke all on function private.same_file(text, text, text, text) from public, anon;
revoke all on function private.shared_album_file(text, text) from public, anon;
grant execute on function private.shared_album_file(text, text) to authenticated;

drop policy if exists "photos: partner reads shared album pictures" on storage.objects;
create policy "photos: partner reads shared album pictures" on storage.objects for select to authenticated
  using (bucket_id in ('memory-photos', 'album-photos') and private.shared_album_file(bucket_id, name));

-- Everything the signed-in person may see of their partner's albums. Null when they have no partner.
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
                                          'cover_photo', a.cover_photo, 'created_at', a.created_at) order by a.created_at desc)
      from public.albums a where a.user_id = other), '[]'::jsonb),
    -- a memory counts only if it belongs to the person whose album it is in
    'links', coalesce((
      select jsonb_agg(jsonb_build_object('album_id', l.album_id, 'memory_id', l.memory_id))
      from public.album_memories l
      join public.albums a on a.id = l.album_id and a.user_id = other
      join public.memories m on m.id = l.memory_id and m.user_id = other), '[]'::jsonb),
    'photos', coalesce((
      select jsonb_agg(jsonb_build_object('id', p.id, 'album_id', p.album_id, 'url', p.url) order by p.created_at)
      from public.album_photos p
      join public.albums a on a.id = p.album_id and a.user_id = other), '[]'::jsonb),
    'memories', coalesce((
      select jsonb_agg(jsonb_build_object('id', m.id, 'title', m.title, 'content', m.content, 'memory_date', m.memory_date,
                                          'photos', m.photos, 'cover_photo', m.cover_photo, 'tags', m.tags, 'is_favorite', m.is_favorite))
      from public.memories m
      where m.user_id = other and exists (
        select 1 from public.album_memories l
        join public.albums a on a.id = l.album_id and a.user_id = other
        where l.memory_id = m.id)), '[]'::jsonb)
  );
end $$;

revoke all on function public.partner_albums() from public, anon;
grant execute on function public.partner_albums() to authenticated;
