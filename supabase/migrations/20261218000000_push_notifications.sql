-- Push notifications that reach a phone even when the app is CLOSED (OPTIONAL: the app works without this).
--
-- Without it the app still shows notifications while it is open or in the background (calendar reminders, "your partner wrote").
-- With it (plus the push-notify function, see supabase/functions/push-notify/README.md) the server can wake the phone:
--   - the morning-of / evening-before reminder for every calendar event, and a week-ahead one for anniversaries and birthdays
--   - "<partner> sent you a message" when you are not on the app
--
-- Run it once in the Supabase SQL editor.

-- one row per phone/browser that said "yes, notify me"
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  endpoint text not null,
  p256dh text not null,
  auth text not null,
  -- the phone's own time zone, so "8 in the morning" means the phone's morning
  timezone text not null default 'UTC',
  user_agent text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, endpoint)
);

alter table public.push_subscriptions enable row level security;

-- you manage your own devices, and only yours (the server function reads them with its own key)
drop policy if exists "push_subscriptions: read own" on public.push_subscriptions;
create policy "push_subscriptions: read own" on public.push_subscriptions for select to authenticated using (user_id = auth.uid());
drop policy if exists "push_subscriptions: add own" on public.push_subscriptions;
create policy "push_subscriptions: add own" on public.push_subscriptions for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "push_subscriptions: update own" on public.push_subscriptions;
create policy "push_subscriptions: update own" on public.push_subscriptions for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "push_subscriptions: delete own" on public.push_subscriptions;
create policy "push_subscriptions: delete own" on public.push_subscriptions for delete to authenticated using (user_id = auth.uid());

create index if not exists push_subscriptions_user_idx on public.push_subscriptions (user_id);

-- which reminders were already sent, so each goes out exactly once (the server function only; nobody else can read or write it)
create table if not exists public.push_reminder_log (
  user_id uuid not null references auth.users (id) on delete cascade,
  key text not null,
  sent_at timestamptz not null default now(),
  primary key (user_id, key)
);

alter table public.push_reminder_log enable row level security;
revoke all on public.push_reminder_log from anon, authenticated;
