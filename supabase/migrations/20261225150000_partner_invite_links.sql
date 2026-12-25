-- Invite links: invite a partner who has no account yet (send the link on WhatsApp).
-- The link carries a random code. Whoever opens it, signs in and presses Connect becomes the inviter's partner.
-- A code works once and for 14 days. Nothing here changes existing tables or functions. Safe to run more than once.

create table if not exists public.partner_invites (
  code text primary key,
  inviter_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '14 days',
  used_by uuid references auth.users (id) on delete set null,
  used_at timestamptz
);

create index if not exists partner_invites_inviter_idx on public.partner_invites (inviter_id);
create index if not exists partner_invites_used_by_idx on public.partner_invites (used_by);

-- no policies on purpose: the app never reads the table, it goes through the three functions below
alter table public.partner_invites enable row level security;
revoke all on table public.partner_invites from public, anon, authenticated;

create schema if not exists private;

-- anyone's current partner, by the same rule as private.current_partner(): newest accepted couple, on both sides
create or replace function private.partner_of(who uuid)
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  other uuid;
  back uuid;
begin
  if who is null then return null; end if;

  select case when c.user1_id = who then c.user2_id else c.user1_id end into other
  from public.couples c
  where c.status = 'accepted' and who in (c.user1_id, c.user2_id)
  order by c.created_at desc limit 1;
  if other is null then return null; end if;

  select case when c.user1_id = other then c.user2_id else c.user1_id end into back
  from public.couples c
  where c.status = 'accepted' and other in (c.user1_id, c.user2_id)
  order by c.created_at desc limit 1;
  if back is distinct from who then return null; end if;

  return other;
end $$;

revoke all on function private.partner_of(uuid) from public, anon, authenticated;

-- my invite code: the one I already have while it is still good for a day, otherwise a new one
create or replace function public.create_partner_invite()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  found_code text;
begin
  if me is null or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
    raise exception 'Please sign in first';
  end if;
  if private.partner_of(me) is not null then
    raise exception 'You are already connected to a partner';
  end if;

  select i.code into found_code
  from public.partner_invites i
  where i.inviter_id = me and i.used_at is null and i.expires_at > now() + interval '1 day'
  order by i.created_at desc limit 1;
  if found_code is not null then return found_code; end if;

  delete from public.partner_invites i where i.inviter_id = me and i.used_at is null;
  found_code := replace(gen_random_uuid()::text, '-', '');
  insert into public.partner_invites (code, inviter_id) values (found_code, me);
  return found_code;
end $$;

-- what the invite page shows, before and after signing in: the inviter's name and whether the link still works.
-- state: ok, own, together, used, expired, inviter_connected, you_connected, unknown
create or replace function public.partner_invite_info(invite_code text)
returns table (inviter_name text, state text)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  invite public.partner_invites%rowtype;
  shown_name text;
begin
  select * into invite from public.partner_invites i where i.code = invite_code;
  if not found then
    return query select ''::text, 'unknown'::text;
    return;
  end if;

  -- people who signed up with Google have no display_name yet, so fall back to their Google name
  select coalesce(
      nullif(btrim(p.display_name), ''),
      nullif(btrim(u.raw_user_meta_data ->> 'full_name'), ''),
      nullif(btrim(u.raw_user_meta_data ->> 'name'), ''),
      'Your partner')
    into shown_name
  from auth.users u
  left join public.profiles p on p.user_id = u.id
  where u.id = invite.inviter_id
  limit 1;

  return query select shown_name, case
    when invite.inviter_id = me then 'own'
    when me is not null and private.partner_of(me) = invite.inviter_id then 'together'
    when invite.used_at is not null then 'used'
    when invite.expires_at <= now() then 'expired'
    when private.partner_of(invite.inviter_id) is not null then 'inviter_connected'
    when me is not null and private.partner_of(me) is not null then 'you_connected'
    else 'ok'
  end;
end $$;

-- press Connect: the two become partners straight away (the inviter already said yes by sending the link)
create or replace function public.accept_partner_invite(invite_code text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  invite public.partner_invites%rowtype;
  mine uuid;
  theirs uuid;
begin
  if me is null or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
    raise exception 'Please sign in first';
  end if;

  select * into invite from public.partner_invites i where i.code = invite_code for update;
  if not found then
    raise exception 'This invite link does not work';
  end if;
  if invite.inviter_id = me then
    raise exception 'This is your own invite link. Send it to your partner.';
  end if;
  if invite.used_at is not null then
    if invite.used_by = me and private.partner_of(me) = invite.inviter_id then
      return invite.inviter_id; -- pressed twice
    end if;
    raise exception 'This invite link has already been used';
  end if;
  if invite.expires_at <= now() then
    raise exception 'This invite link has expired';
  end if;

  -- two links accepted at the same moment must not give one person two partners (always locked in the same order)
  perform pg_advisory_xact_lock(hashtextextended(least(me, invite.inviter_id)::text, 0));
  perform pg_advisory_xact_lock(hashtextextended(greatest(me, invite.inviter_id)::text, 0));

  mine := private.partner_of(me);
  theirs := private.partner_of(invite.inviter_id);

  if mine is distinct from invite.inviter_id then
    if mine is not null then
      raise exception 'You are already connected to a partner. Disconnect in Settings first.';
    end if;
    if theirs is not null then
      raise exception 'This person is already connected to someone else';
    end if;

    -- an old request between the two (either way round) would be in the way
    delete from public.couples c
    where (c.user1_id = me and c.user2_id = invite.inviter_id)
       or (c.user1_id = invite.inviter_id and c.user2_id = me);

    insert into public.couples (user1_id, user2_id, status, requested_by, requested_at, responded_at)
    values (invite.inviter_id, me, 'accepted', invite.inviter_id, now(), now());
  end if;

  update public.partner_invites i set used_by = me, used_at = now() where i.code = invite.code;
  return invite.inviter_id;
end $$;

revoke all on function public.create_partner_invite() from public, anon, authenticated;
revoke all on function public.partner_invite_info(text) from public, anon, authenticated;
revoke all on function public.accept_partner_invite(text) from public, anon, authenticated;
grant execute on function public.create_partner_invite() to authenticated;
grant execute on function public.partner_invite_info(text) to anon, authenticated;
grant execute on function public.accept_partner_invite(text) to authenticated;
