-- Chat: let the database tell the app about new messages the moment they are saved.
--
-- The app already shows new messages, the unread number and read ticks without this (the sender pings the other phone
-- directly, and every phone also checks every few seconds), so nothing breaks if you skip it. Running it makes those
-- updates instant even when the ping is missed (for example a phone that was asleep or offline for a moment).
--
-- Why it may be missing: the older file `add_message_status_fields.sql` ends with this same step, but it also contains
-- `CREATE POLICY IF NOT EXISTS`, which Postgres does not support, so that file stops with an error before it gets here.
--
-- Safe to run more than once.

ALTER TABLE public.messages REPLICA IDENTITY FULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'messages'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;
  END IF;
END $$;
