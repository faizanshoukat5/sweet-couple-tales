-- The partner sees the cycle DATES unless the person who tracks it says otherwise (they can pick "Nothing" on the
-- tracker, or "Dates and feelings" to add today's mood and symptoms). Notes are never shared.
--
-- Accounts still on the old default are moved over once. The screen for choosing had not reached the live site yet, so
-- 'off' was not something anyone had picked there. Running this again changes no one's choice.
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles' and column_name = 'cycle_share' and column_default like '''off''%'
  ) then
    alter table public.profiles alter column cycle_share set default 'phase';
    update public.profiles set cycle_share = 'phase' where cycle_share = 'off';
  end if;
end $$;
