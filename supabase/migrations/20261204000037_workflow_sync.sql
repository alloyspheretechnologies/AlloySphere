-- =============================================================
-- AlloySphere Migration: keep founder, investor and talent workflows in sync
-- =============================================================
-- 1. Removes duplicate notification triggers (users got two notifications
--    for each application, message and follow).
-- 2. Points every workflow notification at the page where the user acts on it.
-- 3. Moves the "accepted applicant joins the team" step into the database so
--    it happens atomically with the status change.
-- 4. Notifies investors when a founder answers their pitch request (the
--    client-side insert was blocked by RLS, so investors never heard back).
-- 5. Adds find_or_create_dm(), which the Message buttons already call.
-- Idempotent: safe to run more than once.
-- =============================================================

ALTER TYPE notification_type ADD VALUE IF NOT EXISTS 'pitch_request_received';
ALTER TYPE notification_type ADD VALUE IF NOT EXISTS 'pitch_request_responded';
ALTER TYPE notification_type ADD VALUE IF NOT EXISTS 'application_updated';

-- -------------------------------------------------------------
-- 1. Duplicate notification triggers
-- -------------------------------------------------------------
-- Each event had two AFTER INSERT triggers creating near-identical
-- notifications. Keep the newer ones (they carry a link) and drop the rest.
DROP TRIGGER IF EXISTS trg_notify_application_received ON public.applications;
DROP TRIGGER IF EXISTS trg_notify_new_message ON public.messages;
DROP TRIGGER IF EXISTS trg_notify_startup_followed ON public.startup_followers;

-- -------------------------------------------------------------
-- 2. New application -> founder (link to the hiring pipeline)
-- -------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.trigger_new_application()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  v_applicant_name    text;
  v_owner_id          uuid;
  v_opportunity_title text;
BEGIN
  SELECT name INTO v_applicant_name FROM profiles WHERE id = NEW.applicant_id;
  SELECT o.title, s.owner_id INTO v_opportunity_title, v_owner_id
  FROM opportunities o JOIN startups s ON s.id = o.startup_id
  WHERE o.id = NEW.opportunity_id;

  IF v_owner_id IS NOT NULL AND v_owner_id <> NEW.applicant_id THEN
    PERFORM create_notification(
      v_owner_id,
      'application_received',
      'New application for ' || COALESCE(v_opportunity_title, 'your role'),
      COALESCE(v_applicant_name, 'Someone') || ' applied for ' || COALESCE(v_opportunity_title, 'your role') || '.',
      jsonb_build_object(
        'application_id', NEW.id,
        'applicant_id', NEW.applicant_id,
        'opportunity_id', NEW.opportunity_id,
        'startup_id', NEW.startup_id,
        'link', '/workspace/recruitment'
      )
    );
  END IF;

  RETURN NEW;
END;
$$;

-- -------------------------------------------------------------
-- 3. Application status change -> talent, and accepted -> team member
-- -------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.notify_application_status()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  v_opp_title    text;
  v_startup_name text;
  v_title        text;
  v_body         text;
  v_type         notification_type;
BEGIN
  IF NEW.status IS NOT DISTINCT FROM OLD.status THEN
    RETURN NEW;
  END IF;

  SELECT title INTO v_opp_title FROM opportunities WHERE id = NEW.opportunity_id;
  SELECT name INTO v_startup_name FROM startups WHERE id = NEW.startup_id;
  v_opp_title := COALESCE(v_opp_title, 'a role');
  v_startup_name := COALESCE(v_startup_name, 'the startup');

  IF NEW.status = 'accepted' THEN
    -- Accepted applicants join the startup team (idempotent).
    INSERT INTO startup_members (startup_id, user_id, role, status)
    VALUES (NEW.startup_id, NEW.applicant_id, 'member', 'active')
    ON CONFLICT (startup_id, user_id)
    DO UPDATE SET status = 'active'
    WHERE startup_members.status <> 'active';

    v_type  := 'application_accepted';
    v_title := 'You''re in! ' || v_startup_name || ' accepted your application';
    v_body  := 'Welcome to the team for ' || v_opp_title || '. Your startup workspace is now open.';
  ELSIF NEW.status = 'rejected' THEN
    v_type  := 'application_rejected';
    v_title := 'Update on your ' || v_opp_title || ' application';
    v_body  := v_startup_name || ' has decided not to move forward this time. Keep exploring open roles.';
  ELSIF NEW.status IN ('reviewing', 'interview') THEN
    v_type  := 'application_updated';
    v_title := CASE NEW.status
                 WHEN 'interview' THEN v_startup_name || ' wants to interview you'
                 ELSE v_startup_name || ' is reviewing your application'
               END;
    v_body  := 'Your application for ' || v_opp_title || ' moved to ' || NEW.status::text || '.';
  ELSE
    RETURN NEW; -- 'applied' / 'withdrawn': nothing to tell the applicant
  END IF;

  PERFORM create_notification(
    NEW.applicant_id,
    v_type,
    v_title,
    v_body,
    jsonb_build_object(
      'application_id', NEW.id,
      'opportunity_id', NEW.opportunity_id,
      'startup_id', NEW.startup_id,
      'status', NEW.status::text,
      'link', '/applications'
    )
  );

  RETURN NEW;
END;
$$;

-- Tell the hiring team when an applicant withdraws.
CREATE OR REPLACE FUNCTION public.notify_application_withdrawn()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  v_owner_id       uuid;
  v_opp_title      text;
  v_applicant_name text;
BEGIN
  IF NEW.status = 'withdrawn' AND OLD.status IS DISTINCT FROM 'withdrawn' THEN
    SELECT s.owner_id INTO v_owner_id FROM startups s WHERE s.id = NEW.startup_id;
    SELECT title INTO v_opp_title FROM opportunities WHERE id = NEW.opportunity_id;
    SELECT name INTO v_applicant_name FROM profiles WHERE id = NEW.applicant_id;

    IF v_owner_id IS NOT NULL THEN
      PERFORM create_notification(
        v_owner_id,
        'application_updated',
        COALESCE(v_applicant_name, 'An applicant') || ' withdrew their application',
        'The application for ' || COALESCE(v_opp_title, 'your role') || ' was withdrawn.',
        jsonb_build_object(
          'application_id', NEW.id,
          'opportunity_id', NEW.opportunity_id,
          'startup_id', NEW.startup_id,
          'link', '/workspace/recruitment'
        )
      );
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_application_withdrawn ON public.applications;
CREATE TRIGGER trg_notify_application_withdrawn
  AFTER UPDATE OF status ON public.applications
  FOR EACH ROW EXECUTE FUNCTION public.notify_application_withdrawn();

-- -------------------------------------------------------------
-- 4. Pitch request answered -> investor
-- -------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.notify_pitch_response()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  v_startup_name text;
BEGIN
  IF NEW.status IN ('accepted', 'declined') AND OLD.status IS DISTINCT FROM NEW.status THEN
    SELECT name INTO v_startup_name FROM startups WHERE id = NEW.startup_id;

    PERFORM create_notification(
      NEW.investor_id,
      'pitch_request_responded',
      CASE NEW.status
        WHEN 'accepted' THEN COALESCE(v_startup_name, 'A startup') || ' accepted your pitch request'
        ELSE COALESCE(v_startup_name, 'A startup') || ' declined your pitch request'
      END,
      COALESCE(NULLIF(LEFT(NEW.response, 200), ''),
        CASE NEW.status
          WHEN 'accepted' THEN 'The founder shared their pitch. Open it and reply to continue the conversation.'
          ELSE 'The founder is not taking this conversation forward right now.'
        END),
      jsonb_build_object(
        'pitch_request_id', NEW.id,
        'startup_id', NEW.startup_id,
        'founder_id', NEW.founder_id,
        'status', NEW.status,
        'link', '/pitch-requests'
      )
    );
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_pitch_response_notify ON public.pitch_requests;
CREATE TRIGGER trg_pitch_response_notify
  AFTER UPDATE OF status ON public.pitch_requests
  FOR EACH ROW EXECUTE FUNCTION public.notify_pitch_response();

-- -------------------------------------------------------------
-- 5. Direct messages: find or create a 1:1 conversation
-- -------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.find_or_create_dm(p_user_a uuid, p_user_b uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  v_me   uuid := public.auth_profile_id();
  v_conv uuid;
BEGIN
  IF v_me IS NULL OR p_user_a IS DISTINCT FROM v_me THEN
    RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501';
  END IF;
  IF p_user_b IS NULL OR p_user_b = v_me THEN
    RAISE EXCEPTION 'Choose someone else to message' USING ERRCODE = '22023';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM profiles WHERE id = p_user_b) THEN
    RAISE EXCEPTION 'User not found' USING ERRCODE = 'P0002';
  END IF;

  SELECT c.id INTO v_conv
  FROM conversations c
  JOIN conversation_participants a ON a.conversation_id = c.id AND a.user_id = v_me
  JOIN conversation_participants b ON b.conversation_id = c.id AND b.user_id = p_user_b
  WHERE c.type = 'direct'
  ORDER BY c.last_message_at DESC NULLS LAST
  LIMIT 1;

  IF v_conv IS NOT NULL THEN
    RETURN v_conv;
  END IF;

  INSERT INTO conversations (type, created_by) VALUES ('direct', v_me) RETURNING id INTO v_conv;
  INSERT INTO conversation_participants (conversation_id, user_id)
  VALUES (v_conv, v_me), (v_conv, p_user_b)
  ON CONFLICT (conversation_id, user_id) DO NOTHING;

  RETURN v_conv;
END;
$$;

REVOKE ALL ON FUNCTION public.find_or_create_dm(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.find_or_create_dm(uuid, uuid) TO authenticated;
