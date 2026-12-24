-- "Delete my account" in Settings. The signed-in person removes their own account and their data; nobody else's.
--
-- p_confirm false (the default) changes nothing and answers 'ready': the app asks that to know the button can work.
--
-- Most tables already follow auth.users with "on delete cascade". This handles the rest, in one transaction:
--   * rows that would block the deletion (quiz attempts, quiz results, date idea favourites and ratings),
--   * rows with no link to auth.users at all (chat messages, couple links),
--   * links that would take the PARTNER's own rows with them (old period logs that name you, quizzes they made for you).
-- Photo and chat files are removed by the app through the Storage API before it calls this.
create or replace function public.delete_my_account(p_confirm boolean default false)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
begin
  if me is null then
    raise exception 'not signed in' using errcode = '28000';
  end if;
  if p_confirm is not true then
    return 'ready';
  end if;

  -- the partner's own rows stay theirs
  update public.period_cycle_logs set partner_id = owner_id where partner_id = me and owner_id <> me;
  update public.custom_quizzes set partner_id = null where partner_id = me and creator_id is distinct from me;
  update public.love_language_quiz_results set partner_id = null, shared_with_partner = false where partner_id = me and user_id <> me;

  delete from public.custom_quiz_attempts where taker_id = me or creator_id = me;
  delete from public.love_language_quiz_results where user_id = me;

  -- your private date ideas go; public ones stay without your name (their link to you becomes empty by itself)
  delete from public.date_idea_favorites
    where user_id = me or idea_id in (select id from public.date_ideas where created_by = me and is_public is not true);
  delete from public.date_idea_ratings
    where user_id = me or idea_id in (select id from public.date_ideas where created_by = me and is_public is not true);
  delete from public.date_ideas where created_by = me and is_public is not true;

  -- the chat between you two, both directions (reactions follow), and the couple link (love notes follow)
  delete from public.messages where sender_id = me or receiver_id = me;
  delete from public.couples where user1_id = me or user2_id = me;

  -- everything else follows the account
  delete from auth.users where id = me;
  return 'deleted';
end;
$$;

revoke all on function public.delete_my_account(boolean) from public, anon;
grant execute on function public.delete_my_account(boolean) to authenticated;

notify pgrst, 'reload schema';
