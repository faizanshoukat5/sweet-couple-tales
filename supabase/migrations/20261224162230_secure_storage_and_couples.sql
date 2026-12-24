-- Two security fixes. Safe to run more than once.
--
-- 1. Stored files: an anonymous visitor could list and open the photos in memory-photos.
-- 2. Partners: one person could mark a partner link "accepted" without the other person agreeing.

begin;

-- 1. Stored files -----------------------------------------------------------------------------------------------------
-- Every path starts with the uploader's user id:
--   memory-photos     <owner>/<file>
--   album-photos      <owner>/albums/<album>/<file>
--   chat_attachments  <sender>/<receiver>/...

update storage.buckets set public = false where id in ('memory-photos', 'album-photos', 'chat_attachments');

-- The old rules have different names in different setup scripts, so remove them by what they cover: every rule that
-- names one of these buckets, and every rule that names no bucket at all (it would apply to these three too).
do $$
declare
  p record;
begin
  for p in
    select policyname
    from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and (
        concat(qual, ' ', with_check) ~ '(memory-photos|album-photos|chat_attachments)'
        or concat(qual, ' ', with_check) !~ 'bucket_id'
      )
  loop
    execute format('drop policy %I on storage.objects', p.policyname);
  end loop;
end
$$;

-- photos: only the owner
create policy "photos: read own" on storage.objects for select to authenticated
  using (bucket_id in ('memory-photos', 'album-photos') and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "photos: add own" on storage.objects for insert to authenticated
  with check (bucket_id in ('memory-photos', 'album-photos') and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "photos: change own" on storage.objects for update to authenticated
  using (bucket_id in ('memory-photos', 'album-photos') and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id in ('memory-photos', 'album-photos') and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "photos: delete own" on storage.objects for delete to authenticated
  using (bucket_id in ('memory-photos', 'album-photos') and (storage.foldername(name))[1] = (select auth.uid())::text);

-- chat files: the sender and the receiver can read, only the sender can write
create policy "chat files: read own conversation" on storage.objects for select to authenticated
  using (
    bucket_id = 'chat_attachments'
    and (select auth.uid())::text in ((storage.foldername(name))[1], (storage.foldername(name))[2])
  );
create policy "chat files: add as sender" on storage.objects for insert to authenticated
  with check (bucket_id = 'chat_attachments' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "chat files: change as sender" on storage.objects for update to authenticated
  using (bucket_id = 'chat_attachments' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'chat_attachments' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "chat files: delete as sender" on storage.objects for delete to authenticated
  using (bucket_id = 'chat_attachments' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- 2. Partner links ----------------------------------------------------------------------------------------------------
-- A link starts as an invitation ('pending') and only the person who was invited can answer it.

alter table public.couples enable row level security;

do $$
declare
  p record;
begin
  for p in select policyname from pg_policies where schemaname = 'public' and tablename = 'couples'
  loop
    execute format('drop policy %I on public.couples', p.policyname);
  end loop;
end
$$;

create policy "couples: read own" on public.couples for select to authenticated
  using ((select auth.uid()) in (user1_id, user2_id));
create policy "couples: invite" on public.couples for insert to authenticated
  with check (user1_id = (select auth.uid()) and requested_by = (select auth.uid()) and status = 'pending');
create policy "couples: answer" on public.couples for update to authenticated
  using ((select auth.uid()) in (user1_id, user2_id))
  with check ((select auth.uid()) in (user1_id, user2_id));
create policy "couples: remove own" on public.couples for delete to authenticated
  using ((select auth.uid()) in (user1_id, user2_id));

-- a policy cannot compare the old row with the new one, so a trigger holds these two rules
create or replace function public.couples_guard_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- no signed-in user: the SQL editor or a server key
  if auth.uid() is null then
    return new;
  end if;
  if new.user1_id is distinct from old.user1_id
     or new.user2_id is distinct from old.user2_id
     or new.requested_by is distinct from old.requested_by then
    raise exception 'The people in a partner request cannot be changed';
  end if;
  if new.status is distinct from old.status
     and (old.status is distinct from 'pending' or auth.uid() is not distinct from old.requested_by) then
    raise exception 'Only the person who was invited can answer a request';
  end if;
  return new;
end;
$$;

drop trigger if exists couples_guard_update_trigger on public.couples;
create trigger couples_guard_update_trigger
  before update on public.couples
  for each row execute function public.couples_guard_update();

commit;
