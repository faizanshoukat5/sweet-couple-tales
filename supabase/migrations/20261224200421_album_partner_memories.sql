-- An album can hold memories of both people: your own, and the ones your partner shares with you.
--
-- Nothing about who can read or change the tables is different. Only partner_albums() changes: when your partner put one
-- of YOUR memories into their album, you now see it there too. A memory its owner keeps private is still shown to nobody else.
--
-- Needs 20261224194912_memory_sharing.sql first.

create or replace function public.partner_albums()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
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
      join public.memories m on m.id = l.memory_id and (m.user_id = me or (m.user_id = other and m.shared))), '[]'::jsonb),
    'photos', coalesce((
      select jsonb_agg(jsonb_build_object('id', p.id, 'album_id', p.album_id, 'url', p.url) order by p.created_at)
      from public.album_photos p
      join public.albums a on a.id = p.album_id and a.user_id = other
      where not private.hidden_file(other, private.memory_path(p.url))), '[]'::jsonb),
    'memories', coalesce((
      select jsonb_agg(jsonb_build_object('id', m.id, 'user_id', m.user_id, 'title', m.title, 'content', m.content, 'memory_date', m.memory_date,
                                          'photos', m.photos, 'cover_photo', m.cover_photo, 'tags', m.tags, 'is_favorite', m.is_favorite))
      from public.memories m
      where (m.user_id = me or (m.user_id = other and m.shared)) and exists (
        select 1 from public.album_memories l
        join public.albums a on a.id = l.album_id and a.user_id = other
        where l.memory_id = m.id)), '[]'::jsonb)
  );
end $$;

revoke all on function public.partner_albums() from public, anon;
grant execute on function public.partner_albums() to authenticated;
