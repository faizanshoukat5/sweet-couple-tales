// push-notify: sends Web Push notifications to phones, even when the app is closed.
//
//   { kind: 'reminders' }  + header x-cron-secret   called every 15 minutes by the schedule: the due calendar reminders
//   { kind: 'message' }    + the signed-in user's JWT   "<you> sent a message": pushes to YOUR PARTNER's phones
//   { kind: 'test' }       + the signed-in user's JWT   pushes to your own phones (the "Send a test" button)
//
// Secrets (supabase secrets set ...): VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, CRON_SECRET, and optionally VAPID_SUBJECT.
// Setup steps are in README.md next to this file.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';
import { dueReminders, localParts } from '../_shared/reminders.ts';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-secret',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
const admin = createClient(SUPABASE_URL, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '', { auth: { persistSession: false, autoRefreshToken: false } });

let configured = false;
function configure(): string | null {
  if (configured) return null;
  const pub = Deno.env.get('VAPID_PUBLIC_KEY');
  const priv = Deno.env.get('VAPID_PRIVATE_KEY');
  if (!pub || !priv) return 'VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY are not set (see README.md)';
  // the "subject" tells the push services who runs this server; your project's own address is a valid one
  webpush.setVapidDetails(Deno.env.get('VAPID_SUBJECT') || SUPABASE_URL || 'https://example.com', pub, priv);
  configured = true;
  return null;
}

interface Sub { id: string; user_id: string; endpoint: string; p256dh: string; auth: string; timezone: string; updated_at?: string }
interface Payload { title: string; body: string; tag?: string; url?: string; renotify?: boolean }

/** push to these devices; returns how many accepted it. A phone that has gone for good (404/410) is forgotten. */
async function sendTo(subs: Sub[], payload: Payload, opts: { ttl: number; urgency: 'normal' | 'high' }): Promise<number> {
  let sent = 0;
  await Promise.all(subs.map(async (s) => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(payload), { TTL: opts.ttl, urgency: opts.urgency });
      sent++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) await admin.from('push_subscriptions').delete().eq('id', s.id);
      else console.error('push failed', code, (e as Error).message);
    }
  }));
  return sent;
}

const clip = (s: unknown, n: number) => String(s ?? '').slice(0, n);

async function partnerOf(userId: string): Promise<string | null> {
  const { data } = await admin
    .from('couples')
    .select('user1_id, user2_id')
    .or(`user1_id.eq.${userId},user2_id.eq.${userId}`)
    .eq('status', 'accepted')
    .order('created_at', { ascending: false })
    .limit(1);
  const c = data?.[0];
  return c ? (c.user1_id === userId ? c.user2_id : c.user1_id) : null;
}

async function runReminders() {
  const now = new Date();
  const { data: subs } = await admin.from('push_subscriptions').select('id, user_id, endpoint, p256dh, auth, timezone, updated_at');
  if (!subs?.length) return { users: 0, reminders: 0, pushes: 0 };

  const byUser = new Map<string, Sub[]>();
  for (const s of subs as Sub[]) byUser.set(s.user_id, [...(byUser.get(s.user_id) ?? []), s]);
  const users = [...byUser.keys()];

  const { data: events } = await admin.from('important_dates').select('id, user_id, title, date, type, created_at').in('user_id', users);
  const { data: logged } = await admin.from('push_reminder_log').select('user_id, key').in('user_id', users);
  const done = new Set((logged ?? []).map((l) => `${l.user_id}|${l.key}`));
  await admin.from('push_reminder_log').delete().lt('sent_at', new Date(now.getTime() - 60 * 86400000).toISOString()); // tidy

  let reminders = 0;
  let pushes = 0;
  for (const [uid, userSubs] of byUser) {
    // the day and hour on the phone that registered last
    const latest = [...userSubs].sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at)))[0];
    const { ymd, hour } = localParts(now, latest.timezone);
    const mine = (events ?? []).filter((e) => e.user_id === uid);
    const byId = new Map(mine.map((e) => [e.id, e]));
    for (const r of dueReminders(mine, ymd, hour)) {
      if (done.has(`${uid}|${r.key}`)) continue;
      // written down BEFORE sending: a second run at the same moment hits the primary key and skips it, so nothing goes out twice
      const { error } = await admin.from('push_reminder_log').insert({ user_id: uid, key: r.key });
      if (error) continue;
      // an event added in the last 30 minutes needs no reminder (they just made it); it is still marked as done
      const added = Date.parse(byId.get(r.eventId)?.created_at ?? '');
      if (!Number.isNaN(added) && now.getTime() - added < 30 * 60_000) continue;
      reminders++;
      pushes += await sendTo(userSubs, { title: r.title, body: r.body, tag: r.tag, url: r.url }, { ttl: 4 * 3600, urgency: 'normal' });
    }
  }
  return { users: users.length, reminders, pushes };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  try {
    const problem = configure();
    if (problem) return json({ error: problem }, 500);
    const body = await req.json().catch(() => ({}));

    if (body.kind === 'reminders') {
      const secret = Deno.env.get('CRON_SECRET');
      if (!secret || req.headers.get('x-cron-secret') !== secret) return json({ error: 'forbidden' }, 403);
      return json(await runReminders());
    }

    // everything below is for a signed-in user
    const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
    const { data, error } = await admin.auth.getUser(token);
    const user = data?.user;
    if (error || !user) return json({ error: 'not signed in' }, 401);

    if (body.kind === 'test') {
      const { data: mine } = await admin.from('push_subscriptions').select('id, user_id, endpoint, p256dh, auth, timezone').eq('user_id', user.id);
      const sent = await sendTo((mine ?? []) as Sub[], { title: 'CoupleConnect test \u{1F495}', body: 'This one came from the server, so alerts reach you with the app closed.', tag: 'test-server' }, { ttl: 600, urgency: 'high' });
      return json({ sent, devices: mine?.length ?? 0 });
    }

    if (body.kind === 'message') {
      const partner = await partnerOf(user.id);
      if (!partner) return json({ sent: 0, devices: 0 });
      const { data: profile } = await admin.from('profiles').select('display_name').eq('user_id', user.id).maybeSingle();
      const name = clip(profile?.display_name || user.email?.split('@')[0] || 'Your partner', 40);
      const { data: theirs } = await admin.from('push_subscriptions').select('id, user_id, endpoint, p256dh, auth, timezone').eq('user_id', partner);
      const sent = await sendTo((theirs ?? []) as Sub[], { title: name, body: 'sent you a message \u{1F4AC}', tag: 'chat', renotify: true, url: '/dashboard?chat=1' }, { ttl: 24 * 3600, urgency: 'high' });
      return json({ sent, devices: theirs?.length ?? 0 });
    }

    return json({ error: 'unknown kind' }, 400);
  } catch (e) {
    console.error(e);
    return json({ error: 'failed' }, 500);
  }
});
