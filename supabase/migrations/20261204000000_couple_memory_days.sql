-- The "N-day streak" on the home screen is the number of days in a row that you OR your partner saved a memory.
--
-- Memories themselves are private to whoever saved them (that has not changed), so one login could not see the other's
-- memories and the streak only ever showed on the account that had added them. This function hands each of you just the
-- DATES (no titles, text or photos) of your own memories and of your accepted partner's memories, so both of you see the
-- same streak.
--
-- Run it once in the Supabase SQL editor. The app works without it (each screen then counts only its own memories).

create or replace function public.couple_memory_days()
returns table (day text)
language sql
stable
security definer
set search_path = public
as $$
  with partner as (
    select case when c.user1_id = auth.uid() then c.user2_id else c.user1_id end as id
    from public.couples c
    where c.status = 'accepted'
      and auth.uid() in (c.user1_id, c.user2_id)
    order by c.created_at desc
    limit 1
  )
  select distinct left(m.memory_date::text, 10) as day
  from public.memories m
  where m.memory_date is not null
    and (m.user_id = auth.uid() or m.user_id = (select id from partner));
$$;

revoke all on function public.couple_memory_days() from public, anon;
grant execute on function public.couple_memory_days() to authenticated;
