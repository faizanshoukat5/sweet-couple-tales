-- Daily check-in for the Cycle tracker: how you feel, your symptoms and an optional note, one row per person per day.
--
-- OPTIONAL to get going: until this is run the app keeps the check-ins on the phone/computer they were made on, and moves
-- them into this table by itself the first time it exists. Run it once in the Supabase SQL editor so they follow you to
-- every device. Like the period log, check-ins are private: only the person who made them can read or change them.

create table if not exists public.cycle_checkins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  log_date date not null,
  mood text,
  symptoms text[] not null default '{}',
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, log_date)
);

alter table public.cycle_checkins enable row level security;

drop policy if exists "cycle_checkins: read own" on public.cycle_checkins;
create policy "cycle_checkins: read own" on public.cycle_checkins for select to authenticated using (user_id = auth.uid());
drop policy if exists "cycle_checkins: add own" on public.cycle_checkins;
create policy "cycle_checkins: add own" on public.cycle_checkins for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "cycle_checkins: change own" on public.cycle_checkins;
create policy "cycle_checkins: change own" on public.cycle_checkins for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "cycle_checkins: delete own" on public.cycle_checkins;
create policy "cycle_checkins: delete own" on public.cycle_checkins for delete to authenticated using (user_id = auth.uid());

grant select, insert, update, delete on public.cycle_checkins to authenticated;
