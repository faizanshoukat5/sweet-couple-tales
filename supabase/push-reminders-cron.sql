-- The schedule that sends calendar reminders to closed phones: every 15 minutes it asks the push-notify function
-- "is anything due?". Run it ONCE in the Supabase SQL editor, after the migration and after `supabase functions deploy push-notify`.
--
-- 1. Replace PUT-YOUR-CRON-SECRET-HERE with the same text you gave:  npx supabase secrets set CRON_SECRET=...
-- 2. (Dashboard -> Database -> Extensions: pg_cron and pg_net must be on; the two lines below turn them on if they are not.)
--
-- Not in supabase/migrations on purpose: it holds a secret and must not run by itself.

create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.schedule(
  'push-reminders',
  '*/15 * * * *',
  $$
  select net.http_post(
    url := 'https://lrendbbxwrzoemyvftpa.supabase.co/functions/v1/push-notify',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', 'PUT-YOUR-CRON-SECRET-HERE'),
    body := '{"kind":"reminders"}'::jsonb
  );
  $$
);

-- to stop it later:  select cron.unschedule('push-reminders');
