-- Gender on the profile, and a safe way for a partner to see the cycle of the person who tracks it.
--
--  * profiles.gender: 'female' | 'male' | 'other' (null = not answered yet).
--  * profiles.cycle_share: what the accepted partner may see. 'off' (default) | 'phase' (period dates) |
--    'full' (dates + today's mood and symptoms). Notes are never shared.
--  * A profile marked male cannot add, change or delete cycle data.
--  * The cycle tables stay private. The partner only gets what partner_cycle() hands out.

alter table public.profiles add column if not exists gender text;
alter table public.profiles add column if not exists cycle_share text not null default 'off';

alter table public.profiles drop constraint if exists profiles_gender_check;
alter table public.profiles add constraint profiles_gender_check check (gender in ('female', 'male', 'other'));
alter table public.profiles drop constraint if exists profiles_cycle_share_check;
alter table public.profiles add constraint profiles_cycle_share_check check (cycle_share in ('off', 'phase', 'full'));

-- restrictive policies are ANDed with the owner-only ones that already exist
do $$
declare
  t text;
  not_male constant text := 'not exists (select 1 from public.profiles p where p.user_id = (select auth.uid()) and p.gender = ''male'')';
begin
  foreach t in array array['period_cycles', 'cycle_checkins', 'period_cycle_logs'] loop
    if to_regclass('public.' || t) is null then continue; end if;
    execute format('drop policy if exists "no cycle editing for male: insert" on public.%I', t);
    execute format('drop policy if exists "no cycle editing for male: update" on public.%I', t);
    execute format('drop policy if exists "no cycle editing for male: delete" on public.%I', t);
    execute format('create policy "no cycle editing for male: insert" on public.%I as restrictive for insert with check (%s)', t, not_male);
    execute format('create policy "no cycle editing for male: update" on public.%I as restrictive for update using (%s) with check (%s)', t, not_male, not_male);
    execute format('create policy "no cycle editing for male: delete" on public.%I as restrictive for delete using (%s)', t, not_male);
  end loop;
end $$;

-- What the signed-in person may see of their partner's cycle. Null when they have no partner.
-- The partner is the one in your newest accepted link, and only if you are also the one in theirs: nobody else.
-- p_today is the viewer's calendar day (for today's check-in); it cannot be used to read older days.
create or replace function public.partner_cycle(p_today date default current_date)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  other uuid;
  back uuid;
  who record;
  day date := case when p_today between current_date - 1 and current_date + 1 then p_today else current_date end;
  result jsonb;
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

  select p.display_name, p.gender, p.cycle_share into who from public.profiles p where p.user_id = other;

  result := jsonb_build_object(
    'partner_id', other,
    'name', who.display_name,
    'gender', who.gender,
    'share', coalesce(who.cycle_share, 'off'),
    'logs', '[]'::jsonb,
    'today', null
  );
  if coalesce(who.cycle_share, 'off') = 'off' or who.gender = 'male' then return result; end if;

  result := jsonb_set(result, '{logs}', coalesce((
    select jsonb_agg(jsonb_build_object('cycle_start_date', x.cycle_start_date, 'cycle_length', x.cycle_length, 'period_length', x.period_length)
                     order by x.cycle_start_date desc)
    from (select cycle_start_date, cycle_length, period_length from public.period_cycles
          where user_id = other order by cycle_start_date desc limit 24) x
  ), '[]'::jsonb));

  if who.cycle_share = 'full' then
    result := jsonb_set(result, '{today}', coalesce((
      select jsonb_build_object('mood', k.mood, 'symptoms', to_jsonb(k.symptoms))
      from public.cycle_checkins k where k.user_id = other and k.log_date = day
    ), 'null'::jsonb));
  end if;

  return result;
end $$;

revoke all on function public.partner_cycle(date) from public, anon;
grant execute on function public.partner_cycle(date) to authenticated;
