-- Partner invitations by email. Profiles are private (you can read your own and your accepted partner's), so the app
-- could not find the person being invited and could not show who had sent a request. These two functions hand out only
-- what those screens need. Safe to run more than once.

-- the person with exactly this email address: id and name, nothing else
create or replace function public.find_partner(partner_email text)
returns table (user_id uuid, display_name text)
language sql
stable
security definer
set search_path = ''
as $$
  select p.user_id, p.display_name
  from public.profiles p
  where auth.uid() is not null
    and not coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false)
    and lower(p.email) = lower(btrim(partner_email))
  limit 1;
$$;

-- my unanswered requests with the other person's name and picture.
-- The email comes back only for requests sent TO me, so nobody can collect addresses by sending invitations.
create or replace function public.pending_partner_requests()
returns table (id uuid, user1_id uuid, user2_id uuid, requested_by uuid, display_name text, email text, avatar_url text)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id, c.user1_id, c.user2_id, c.requested_by,
         p.display_name,
         case when c.requested_by <> auth.uid() then p.email end,
         p.avatar_url
  from public.couples c
  left join public.profiles p
    on p.user_id = case when c.user1_id = auth.uid() then c.user2_id else c.user1_id end
  where c.status = 'pending'
    and auth.uid() in (c.user1_id, c.user2_id);
$$;

revoke all on function public.find_partner(text) from public, anon;
revoke all on function public.pending_partner_requests() from public, anon;
grant execute on function public.find_partner(text) to authenticated;
grant execute on function public.pending_partner_requests() to authenticated;
