-- Date ideas that a person adds are for that person and their connected partner only.
-- The built-in ideas (no author) stay visible to everyone.
-- Before this, every added idea was saved as public and anyone could read it, even signed out.

-- an idea with an author is never public, whatever the app sends
create or replace function private.date_idea_not_public()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.created_by is not null then
    new.is_public := false;
  end if;
  return new;
end $$;

drop trigger if exists date_ideas_not_public on public.date_ideas;
create trigger date_ideas_not_public
  before insert or update on public.date_ideas
  for each row execute function private.date_idea_not_public();

-- the Date ideas page never sent an author, so the insert rule turned every idea away
alter table public.date_ideas alter column created_by set default auth.uid();

update public.date_ideas set is_public = false where created_by is not null and is_public is distinct from false;

grant execute on function private.current_partner() to authenticated;

drop policy if exists "Public ideas are viewable by all" on public.date_ideas;

-- two rules, because signed-out visitors cannot (and need not) ask who a partner is
drop policy if exists "date_ideas: built-in ideas" on public.date_ideas;
create policy "date_ideas: built-in ideas" on public.date_ideas
  for select to anon, authenticated
  using (created_by is null and is_public);

drop policy if exists "date_ideas: own and partner's" on public.date_ideas;
create policy "date_ideas: own and partner's" on public.date_ideas
  for select to authenticated
  using (created_by = (select auth.uid()) or created_by = (select private.current_partner()));
