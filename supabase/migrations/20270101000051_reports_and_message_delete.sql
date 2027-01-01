-- 1. People can delete a message they sent. The copy of its text in the other
--    person's notifications goes too, and the conversation's "last message"
--    time moves back so it doesn't look unread.
-- 2. Reports about posts, comments, messages, profiles, startups and roles.
--    Only the server writes and reads them (service role); members can't.
-- Safe to run more than once. Changes no existing rows.
BEGIN;

DROP POLICY IF EXISTS "messages_delete" ON public.messages;
CREATE POLICY "messages_delete" ON public.messages
  FOR DELETE TO authenticated USING (sender_id = auth_profile_id());

CREATE OR REPLACE FUNCTION public.handle_message_deleted()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
BEGIN
  -- The notification is made in the same transaction as the message, so the times match.
  DELETE FROM notifications n
  USING conversation_participants cp
  WHERE cp.conversation_id = OLD.conversation_id
    AND n.user_id = cp.user_id
    AND n.type = 'message'
    AND n.created_at = OLD.created_at
    AND n.data->>'conversation_id' = OLD.conversation_id::text
    AND n.data->>'sender_id' = OLD.sender_id::text;

  UPDATE conversations c
  SET last_message_at = (SELECT max(m.created_at) FROM messages m WHERE m.conversation_id = c.id)
  WHERE c.id = OLD.conversation_id AND c.last_message_at <= OLD.created_at;
  RETURN OLD;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.handle_message_deleted() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_message_deleted ON public.messages;
CREATE TRIGGER trg_message_deleted
  AFTER DELETE ON public.messages
  FOR EACH ROW EXECUTE FUNCTION public.handle_message_deleted();

CREATE TABLE IF NOT EXISTS public.reports (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  kind        text NOT NULL CHECK (kind IN ('post', 'comment', 'message', 'profile', 'startup', 'role')),
  -- No foreign key: the report must outlive the thing it is about.
  target_id   uuid NOT NULL,
  target_name text NOT NULL CHECK (char_length(target_name) <= 200),
  -- What it said when it was reported, in case it is changed or deleted later.
  excerpt     text CHECK (char_length(excerpt) <= 2000),
  reason      text NOT NULL CHECK (reason IN ('intimate', 'harassment', 'fake', 'illegal', 'spam', 'other')),
  details     text CHECK (char_length(details) <= 2000),
  status      text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'handled')),
  emailed_at  timestamptz,
  handled_at  timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_reports_created ON public.reports (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reports_reporter ON public.reports (reporter_id);

ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.reports FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.reports TO service_role;

COMMIT;
