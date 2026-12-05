-- =================================================================
-- CHAT UPGRADE: emoji reactions, edit and unsend your own messages
-- Run this whole file once in the Supabase SQL Editor (safe to run again).
-- =================================================================

-- 1. Edit / unsend: two new columns on messages --------------------
--    edited_at  = when the sender last changed the text
--    deleted_at = when the sender unsent it (the row stays as a "message unsent" placeholder,
--                 its text and attachment are cleared by the app)
ALTER TABLE public.messages
  ADD COLUMN IF NOT EXISTS edited_at  timestamp with time zone,
  ADD COLUMN IF NOT EXISTS deleted_at timestamp with time zone;

-- The existing UPDATE policy only lets the RECEIVER update a message (to mark it read).
-- The sender needs to be able to edit / unsend their own messages too.
DROP POLICY IF EXISTS "Users can edit their own messages" ON public.messages;
CREATE POLICY "Users can edit their own messages"
ON public.messages FOR UPDATE
USING (auth.uid() = sender_id)
WITH CHECK (auth.uid() = sender_id);

-- 2. Reactions: one emoji per person per message -------------------
CREATE TABLE IF NOT EXISTS public.message_reactions (
  message_id uuid NOT NULL REFERENCES public.messages(id) ON DELETE CASCADE,
  user_id    uuid NOT NULL REFERENCES auth.users(id)     ON DELETE CASCADE,
  emoji      text NOT NULL CHECK (char_length(emoji) BETWEEN 1 AND 16),
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  PRIMARY KEY (message_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_message_reactions_user ON public.message_reactions (user_id);

ALTER TABLE public.message_reactions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Read reactions on my conversations"  ON public.message_reactions;
DROP POLICY IF EXISTS "React to messages in my conversations" ON public.message_reactions;
DROP POLICY IF EXISTS "Change my own reaction"               ON public.message_reactions;
DROP POLICY IF EXISTS "Remove my own reaction"               ON public.message_reactions;

-- you can see reactions on messages you sent or received
CREATE POLICY "Read reactions on my conversations"
ON public.message_reactions FOR SELECT
USING (EXISTS (
  SELECT 1 FROM public.messages m
  WHERE m.id = message_id AND (auth.uid() = m.sender_id OR auth.uid() = m.receiver_id)
));

-- you can react as yourself, to messages you sent or received
CREATE POLICY "React to messages in my conversations"
ON public.message_reactions FOR INSERT
WITH CHECK (
  auth.uid() = user_id AND EXISTS (
    SELECT 1 FROM public.messages m
    WHERE m.id = message_id AND (auth.uid() = m.sender_id OR auth.uid() = m.receiver_id)
  )
);

CREATE POLICY "Change my own reaction"
ON public.message_reactions FOR UPDATE
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Remove my own reaction"
ON public.message_reactions FOR DELETE
USING (auth.uid() = user_id);

-- live updates (so a reaction shows up on the other phone straight away)
ALTER TABLE public.message_reactions REPLICA IDENTITY FULL;
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'message_reactions'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.message_reactions;
  END IF;
END $$;

-- 3. Only the sender may change what a message says ----------------
--    (the receiver's UPDATE permission is meant for read receipts only)
CREATE OR REPLACE FUNCTION public.messages_guard_update()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND auth.uid() <> OLD.sender_id THEN
    IF NEW.content           IS DISTINCT FROM OLD.content
    OR NEW.attachment_url    IS DISTINCT FROM OLD.attachment_url
    OR NEW.attachment_type   IS DISTINCT FROM OLD.attachment_type
    OR NEW.edited_at         IS DISTINCT FROM OLD.edited_at
    OR NEW.deleted_at        IS DISTINCT FROM OLD.deleted_at
    OR NEW.sender_id         IS DISTINCT FROM OLD.sender_id
    OR NEW.receiver_id       IS DISTINCT FROM OLD.receiver_id
    OR NEW.reply_to          IS DISTINCT FROM OLD.reply_to THEN
      RAISE EXCEPTION 'Only the sender can change a message';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS messages_guard_update_trigger ON public.messages;
CREATE TRIGGER messages_guard_update_trigger
  BEFORE UPDATE ON public.messages
  FOR EACH ROW
  EXECUTE FUNCTION public.messages_guard_update();

SELECT 'Chat upgrade applied: reactions, edit and unsend are ready.' AS status;
