-- The partner sees the whole cycle tracker: every logged period and every daily check-in, with mood, symptoms and notes.
-- There is no sharing choice any more; profiles.cycle_share stays in the table but is no longer read.
--  * The cycle tables stay private: the partner only reads, and only through this function.
--  * The partner is the one in your newest accepted link, and only if you are also the one in theirs: nobody else.
-- p_today is no longer used; it stays so the app's call is the same before and after this change.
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

  select p.display_name, p.gender into who from public.profiles p where p.user_id = other;

  result := jsonb_build_object(
    'partner_id', other,
    'name', who.display_name,
    'gender', who.gender,
    'logs', '[]'::jsonb,
    'checkins', '[]'::jsonb
  );
  if who.gender = 'male' then return result; end if;

  -- the same amounts the tracker itself loads
  result := jsonb_set(result, '{logs}', coalesce((
    select jsonb_agg(jsonb_build_object(
             'id', x.id, 'cycle_start_date', x.cycle_start_date, 'cycle_length', x.cycle_length, 'period_length', x.period_length,
             'mood', x.mood, 'symptoms', to_jsonb(x.symptoms), 'notes', x.notes)
           order by x.cycle_start_date desc)
    from (select * from public.period_cycles where user_id = other order by cycle_start_date desc limit 24) x
  ), '[]'::jsonb));

  result := jsonb_set(result, '{checkins}', coalesce((
    select jsonb_agg(jsonb_build_object('log_date', k.log_date, 'mood', k.mood, 'symptoms', to_jsonb(k.symptoms), 'notes', k.notes)
           order by k.log_date desc)
    from (select * from public.cycle_checkins where user_id = other order by log_date desc limit 400) k
  ), '[]'::jsonb));

  return result;
end $$;

revoke all on function public.partner_cycle(date) from public, anon;
grant execute on function public.partner_cycle(date) to authenticated;

notify pgrst, 'reload schema';
