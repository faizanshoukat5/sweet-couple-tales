-- "Last seen" for your partner, kept by the database so it is right even when you were not looking at the moment they left.
--
-- Without this the app still shows a last-seen time, but only what it can work out on its own: the moment THIS device saw
-- your partner leave, the newest message they sent you and the newest of your messages they read. That misses the case "they
-- opened the app, looked around and left while you were offline". With this, each app reports in every ~45 seconds while it
-- is open and the moment it is left, and the time is taken from the SERVER's clock (so a phone with a wrong clock cannot skew it).
--
-- Run it once in the Supabase SQL editor. The app works without it.

create table if not exists public.user_presence (
  user_id uuid primary key references auth.users (id) on delete cascade,
  last_seen_at timestamptz not null default now()
);

-- nobody reads or writes this table directly: only the two functions below do
alter table public.user_presence enable row level security;
revoke all on public.user_presence from anon, authenticated;

-- "I am here": stamps the server's clock for the signed-in user and returns it
create or replace function public.touch_last_seen()
returns timestamptz
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  t timestamptz := now();
begin
  if auth.uid() is null then
    return null;
  end if;
  insert into public.user_presence (user_id, last_seen_at)
  values (auth.uid(), t)
  on conflict (user_id) do update set last_seen_at = excluded.last_seen_at;
  return t;
end;
$$;

-- when the accepted partner last reported in, plus the server's "now" (so the app can convert it to the device's own clock)
create or replace function public.partner_last_seen()
returns table (last_seen_at timestamptz, server_now timestamptz)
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
  select p.last_seen_at, now() as server_now
  from public.user_presence p
  where p.user_id = (select id from partner);
$$;

revoke all on function public.touch_last_seen() from public, anon;
revoke all on function public.partner_last_seen() from public, anon;
grant execute on function public.touch_last_seen() to authenticated;
grant execute on function public.partner_last_seen() to authenticated;
