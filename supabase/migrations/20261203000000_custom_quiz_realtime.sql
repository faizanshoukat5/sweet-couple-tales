-- Custom quizzes: show a quiz (or answers) from your partner the moment it is sent.
-- Without this the app still looks for new quizzes every few seconds, so it works either way; this just makes it instant.
-- Safe to run more than once.

ALTER TABLE public.custom_quizzes         REPLICA IDENTITY FULL;
ALTER TABLE public.custom_quiz_attempts   REPLICA IDENTITY FULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'custom_quizzes'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.custom_quizzes;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'custom_quiz_attempts'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.custom_quiz_attempts;
  END IF;
END $$;
