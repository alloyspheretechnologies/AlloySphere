-- =============================================================
-- AlloySphere Migration: investor-ready startups
-- =============================================================
-- 1. startup_fundraising: one row per startup with the round, the ask, key
--    metrics, traction, team highlights and use of funds. Founders choose who
--    can read it: every signed-in member, or investors only.
-- 2. Data room: investors can ask for access (data_room_requests); founders
--    approve, decline, grant and revoke through SECURITY DEFINER functions.
--    Files live in the startup_documents bucket at
--    <auth uid>/<startup id>/<file>, and a file is readable exactly when its
--    startup_documents row is (members, admins, public rows, and
--    investor-facing rows for investors with active access).
-- 3. Founders can request an intro to an investor. pitch_requests gains
--    initiated_by ('investor' | 'founder'); the other side answers.
--    Rate limits are enforced in the database.
-- 4. Investors can keep a private pipeline stage and notes on saved startups.
-- Idempotent: safe to run more than once.
-- =============================================================

ALTER TYPE notification_type ADD VALUE IF NOT EXISTS 'pitch_request_received';
ALTER TYPE notification_type ADD VALUE IF NOT EXISTS 'pitch_request_responded';
ALTER TYPE notification_type ADD VALUE IF NOT EXISTS 'data_room_request';
ALTER TYPE notification_type ADD VALUE IF NOT EXISTS 'data_room_access_granted';

-- -------------------------------------------------------------
-- Helpers
-- -------------------------------------------------------------
-- Owner of a startup: startups.owner_id, or an active 'owner' member row.
CREATE OR REPLACE FUNCTION public.is_startup_owner_or_creator(p_startup_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.startups s
    WHERE s.id = p_startup_id AND s.owner_id = public.auth_profile_id()
  ) OR public.is_startup_owner(p_startup_id);
$$;

CREATE OR REPLACE FUNCTION public.current_profile_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT role::text FROM public.profiles WHERE id = public.auth_profile_id();
$$;

REVOKE EXECUTE ON FUNCTION public.is_startup_owner_or_creator(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.current_profile_role() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_startup_owner_or_creator(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.current_profile_role() TO authenticated, service_role;

-- -------------------------------------------------------------
-- 1. Fundraising profile
-- -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.startup_fundraising (
  startup_id        uuid PRIMARY KEY REFERENCES public.startups(id) ON DELETE CASCADE,
  is_raising        boolean NOT NULL DEFAULT false,
  round_type        text CHECK (round_type IN ('pre_seed', 'seed', 'pre_series_a', 'series_a', 'series_b', 'bridge', 'grant', 'other')),
  instrument        text CHECK (instrument IN ('equity', 'safe', 'convertible_note', 'ccd', 'ccps', 'grant', 'undecided')),
  currency          text NOT NULL DEFAULT 'INR' CHECK (currency IN ('INR', 'USD')),
  ask_amount        numeric(16,2) CHECK (ask_amount IS NULL OR ask_amount >= 0),
  committed_amount  numeric(16,2) CHECK (committed_amount IS NULL OR committed_amount >= 0),
  min_ticket        numeric(16,2) CHECK (min_ticket IS NULL OR min_ticket >= 0),
  one_liner         text CHECK (char_length(one_liner) <= 200),
  traction_summary  text CHECK (char_length(traction_summary) <= 2000),
  use_of_funds      text CHECK (char_length(use_of_funds) <= 2000),
  team_highlights   text CHECK (char_length(team_highlights) <= 2000),
  monthly_revenue   numeric(16,2) CHECK (monthly_revenue IS NULL OR monthly_revenue >= 0),
  active_users      integer CHECK (active_users IS NULL OR active_users >= 0),
  paying_customers  integer CHECK (paying_customers IS NULL OR paying_customers >= 0),
  growth_rate_pct   numeric(7,2),
  runway_months     integer CHECK (runway_months IS NULL OR runway_months >= 0),
  extra_metrics     jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(extra_metrics) = 'array' AND jsonb_array_length(extra_metrics) <= 6),
  founded_year      integer CHECK (founded_year IS NULL OR founded_year BETWEEN 1990 AND 2100),
  location          text CHECK (char_length(location) <= 120),
  visibility        text NOT NULL DEFAULT 'investors' CHECK (visibility IN ('signed_in', 'investors')),
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_startup_fundraising_raising ON public.startup_fundraising(is_raising) WHERE is_raising;

DROP TRIGGER IF EXISTS trg_startup_fundraising_updated_at ON public.startup_fundraising;
CREATE TRIGGER trg_startup_fundraising_updated_at
  BEFORE UPDATE ON public.startup_fundraising
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

ALTER TABLE public.startup_fundraising ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "startup_fundraising_select" ON public.startup_fundraising;
DROP POLICY IF EXISTS "startup_fundraising_insert" ON public.startup_fundraising;
DROP POLICY IF EXISTS "startup_fundraising_update" ON public.startup_fundraising;
DROP POLICY IF EXISTS "startup_fundraising_delete" ON public.startup_fundraising;

CREATE POLICY "startup_fundraising_select" ON public.startup_fundraising FOR SELECT TO authenticated
  USING (
    public.is_startup_member(startup_id)
    OR public.is_admin()
    OR (
      EXISTS (
        SELECT 1 FROM public.startups s
        WHERE s.id = startup_fundraising.startup_id
          AND s.visibility = 'public' AND s.status = 'active'
      )
      AND (
        visibility = 'signed_in'
        OR (SELECT public.current_profile_role()) IN ('investor', 'admin')
      )
    )
  );
CREATE POLICY "startup_fundraising_insert" ON public.startup_fundraising FOR INSERT TO authenticated
  WITH CHECK (public.is_startup_admin(startup_id) OR public.is_startup_owner_or_creator(startup_id));
CREATE POLICY "startup_fundraising_update" ON public.startup_fundraising FOR UPDATE TO authenticated
  USING (public.is_startup_admin(startup_id) OR public.is_startup_owner_or_creator(startup_id))
  WITH CHECK (public.is_startup_admin(startup_id) OR public.is_startup_owner_or_creator(startup_id));
CREATE POLICY "startup_fundraising_delete" ON public.startup_fundraising FOR DELETE TO authenticated
  USING (public.is_startup_owner_or_creator(startup_id));

GRANT SELECT, INSERT, UPDATE, DELETE ON public.startup_fundraising TO authenticated;
GRANT ALL ON public.startup_fundraising TO service_role;

-- -------------------------------------------------------------
-- 2. Data room
-- -------------------------------------------------------------
-- Document uploads: allow owners/admins (not only the owner-member row).
DO $$
BEGIN
  IF to_regclass('public.startup_documents') IS NOT NULL THEN
    DROP POLICY IF EXISTS "startup_documents_insert" ON public.startup_documents;
    CREATE POLICY "startup_documents_insert" ON public.startup_documents FOR INSERT TO authenticated
      WITH CHECK (
        (public.is_startup_admin(startup_id) OR public.is_startup_owner_or_creator(startup_id))
        AND uploaded_by = (SELECT auth.uid())
      );
    DROP POLICY IF EXISTS "startup_documents_update" ON public.startup_documents;
    CREATE POLICY "startup_documents_update" ON public.startup_documents FOR UPDATE TO authenticated
      USING (public.is_startup_admin(startup_id) OR public.is_startup_owner_or_creator(startup_id))
      WITH CHECK (public.is_startup_admin(startup_id) OR public.is_startup_owner_or_creator(startup_id));
    DROP POLICY IF EXISTS "startup_documents_delete" ON public.startup_documents;
    CREATE POLICY "startup_documents_delete" ON public.startup_documents FOR DELETE TO authenticated
      USING (public.is_startup_admin(startup_id) OR public.is_startup_owner_or_creator(startup_id));
  END IF;
END $$;

-- A storage object in startup_documents is readable when a startup_documents
-- row points at it and the caller may read that row.
CREATE OR REPLACE FUNCTION public.can_read_startup_document_object(p_name text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.startup_documents d
    WHERE d.file_url = p_name
      AND (
        public.is_startup_member(d.startup_id)
        OR public.is_admin()
        OR d.is_public = true
        OR (d.category = 'investor_facing' AND public.has_data_room_access(d.startup_id))
      )
  );
$$;
REVOKE EXECUTE ON FUNCTION public.can_read_startup_document_object(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_read_startup_document_object(text) TO authenticated, service_role;

DROP POLICY IF EXISTS "startup_documents_storage_select" ON storage.objects;
CREATE POLICY "startup_documents_storage_select" ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'startup_documents'
    AND (
      (storage.foldername(name))[1] = (SELECT auth.uid())::text
      OR public.can_read_startup_document_object(name)
    )
  );

-- Uploads go to <auth uid>/<startup id>/<file> and need owner/admin rights on that startup.
DROP POLICY IF EXISTS "startup_documents_storage_insert" ON storage.objects;
CREATE POLICY "startup_documents_storage_insert" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'startup_documents'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
    AND (
      public.is_startup_admin(public.try_uuid((storage.foldername(name))[2]))
      OR public.is_startup_owner_or_creator(public.try_uuid((storage.foldername(name))[2]))
    )
  );

-- Access requests from investors
CREATE TABLE IF NOT EXISTS public.data_room_requests (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  startup_id    uuid NOT NULL REFERENCES public.startups(id) ON DELETE CASCADE,
  investor_id   uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  message       text CHECK (char_length(message) <= 1000),
  status        text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'declined')),
  responded_by  uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at    timestamptz NOT NULL DEFAULT now(),
  responded_at  timestamptz,
  UNIQUE (startup_id, investor_id)
);
CREATE INDEX IF NOT EXISTS idx_data_room_requests_startup ON public.data_room_requests(startup_id);
CREATE INDEX IF NOT EXISTS idx_data_room_requests_investor ON public.data_room_requests(investor_id);
CREATE INDEX IF NOT EXISTS idx_data_room_requests_responded_by ON public.data_room_requests(responded_by);

ALTER TABLE public.data_room_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "data_room_requests_select" ON public.data_room_requests;
DROP POLICY IF EXISTS "data_room_requests_insert" ON public.data_room_requests;
DROP POLICY IF EXISTS "data_room_requests_delete" ON public.data_room_requests;

CREATE POLICY "data_room_requests_select" ON public.data_room_requests FOR SELECT TO authenticated
  USING (
    investor_id = (SELECT public.auth_profile_id())
    OR public.is_startup_admin(startup_id)
    OR public.is_startup_owner_or_creator(startup_id)
    OR public.is_admin()
  );
CREATE POLICY "data_room_requests_insert" ON public.data_room_requests FOR INSERT TO authenticated
  WITH CHECK (
    investor_id = (SELECT public.auth_profile_id())
    AND status = 'pending'
    AND responded_by IS NULL
    AND responded_at IS NULL
    AND (SELECT public.current_profile_role()) IN ('investor', 'admin')
    AND EXISTS (
      SELECT 1 FROM public.startups s
      WHERE s.id = data_room_requests.startup_id
        AND s.visibility = 'public' AND s.status = 'active'
    )
  );
-- Investors can withdraw (or clear a declined request and ask again later).
CREATE POLICY "data_room_requests_delete" ON public.data_room_requests FOR DELETE TO authenticated
  USING (investor_id = (SELECT public.auth_profile_id()) AND status <> 'approved');

GRANT SELECT, INSERT, DELETE ON public.data_room_requests TO authenticated;
GRANT ALL ON public.data_room_requests TO service_role;

-- Max 20 open data room requests per investor.
-- SECURITY INVOKER on purpose: is_privileged_caller() must see the real
-- caller, and RLS already shows the caller every row it needs to count.
CREATE OR REPLACE FUNCTION public.limit_data_room_requests()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF public.is_privileged_caller() THEN
    RETURN NEW;
  END IF;
  IF (SELECT count(*) FROM public.data_room_requests
      WHERE investor_id = NEW.investor_id AND status = 'pending') >= 20 THEN
    RAISE EXCEPTION 'You have 20 data room requests waiting for a reply. Wait for founders to respond before asking for more.'
      USING ERRCODE = 'P0001', HINT = 'LIMIT_EXCEEDED';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_limit_data_room_requests ON public.data_room_requests;
CREATE TRIGGER trg_limit_data_room_requests
  BEFORE INSERT ON public.data_room_requests
  FOR EACH ROW EXECUTE FUNCTION public.limit_data_room_requests();

CREATE OR REPLACE FUNCTION public.notify_data_room_request()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_investor_name text;
  v_startup_name  text;
  v_owner_id      uuid;
BEGIN
  SELECT name INTO v_investor_name FROM profiles WHERE id = NEW.investor_id;
  SELECT name, owner_id INTO v_startup_name, v_owner_id FROM startups WHERE id = NEW.startup_id;
  IF v_owner_id IS NULL THEN
    RETURN NEW;
  END IF;

  PERFORM create_notification(
    v_owner_id,
    'data_room_request',
    COALESCE(v_investor_name, 'An investor') || ' asked to see the ' || COALESCE(v_startup_name, 'startup') || ' data room',
    COALESCE(NULLIF(LEFT(NEW.message, 200), ''), 'Review the request and choose whether to share your investor documents.'),
    jsonb_build_object(
      'data_room_request_id', NEW.id,
      'investor_id', NEW.investor_id,
      'startup_id', NEW.startup_id,
      'link', '/workspace/data-room'
    )
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_data_room_request ON public.data_room_requests;
CREATE TRIGGER trg_notify_data_room_request
  AFTER INSERT ON public.data_room_requests
  FOR EACH ROW EXECUTE FUNCTION public.notify_data_room_request();

-- Grant (or renew) data room access to an investor, by profile id.
CREATE OR REPLACE FUNCTION public.grant_data_room_access(
  p_startup_id uuid,
  p_investor_profile_id uuid,
  p_expires_in_days integer DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_me            uuid := public.auth_profile_id();
  v_investor_uid  uuid;
  v_investor_role text;
  v_access_id     uuid;
  v_expires       timestamptz;
  v_startup_name  text;
  v_slug          text;
BEGIN
  IF v_me IS NULL OR NOT public.is_startup_owner_or_creator(p_startup_id) THEN
    RAISE EXCEPTION 'Only the startup owner can share the data room' USING ERRCODE = '42501';
  END IF;
  IF p_expires_in_days IS NOT NULL AND (p_expires_in_days < 1 OR p_expires_in_days > 365) THEN
    RAISE EXCEPTION 'Access can last between 1 and 365 days' USING ERRCODE = '22023';
  END IF;

  SELECT user_id, role::text INTO v_investor_uid, v_investor_role
  FROM profiles WHERE id = p_investor_profile_id;
  IF v_investor_uid IS NULL THEN
    RAISE EXCEPTION 'Investor not found' USING ERRCODE = 'P0002';
  END IF;
  IF v_investor_role NOT IN ('investor', 'admin') THEN
    RAISE EXCEPTION 'Data room access is for investors only' USING ERRCODE = '22023';
  END IF;

  v_expires := CASE WHEN p_expires_in_days IS NULL THEN NULL ELSE now() + make_interval(days => p_expires_in_days) END;

  INSERT INTO data_room_access (startup_id, investor_id, granted_by, status, expires_at)
  VALUES (p_startup_id, v_investor_uid, auth.uid(), 'active', v_expires)
  ON CONFLICT (startup_id, investor_id)
  DO UPDATE SET status = 'active', expires_at = EXCLUDED.expires_at, granted_by = EXCLUDED.granted_by
  RETURNING id INTO v_access_id;

  UPDATE data_room_requests
  SET status = 'approved', responded_by = v_me, responded_at = now()
  WHERE startup_id = p_startup_id AND investor_id = p_investor_profile_id AND status = 'pending';

  SELECT name, slug INTO v_startup_name, v_slug FROM startups WHERE id = p_startup_id;
  PERFORM create_notification(
    p_investor_profile_id,
    'data_room_access_granted',
    COALESCE(v_startup_name, 'A startup') || ' shared its data room with you',
    CASE WHEN v_expires IS NULL
      THEN 'You can now open their investor documents.'
      ELSE 'You can open their investor documents until ' || to_char(v_expires, 'DD Mon YYYY') || '.'
    END,
    jsonb_build_object(
      'startup_id', p_startup_id,
      'access_id', v_access_id,
      'link', '/startup/' || COALESCE(v_slug, '') || '?tab=fundraising'
    )
  );

  RETURN v_access_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.decline_data_room_request(p_request_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_startup uuid;
BEGIN
  SELECT startup_id INTO v_startup FROM data_room_requests WHERE id = p_request_id;
  IF v_startup IS NULL OR NOT public.is_startup_owner_or_creator(v_startup) THEN
    RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501';
  END IF;
  UPDATE data_room_requests
  SET status = 'declined', responded_by = public.auth_profile_id(), responded_at = now()
  WHERE id = p_request_id AND status = 'pending';
END;
$$;

CREATE OR REPLACE FUNCTION public.revoke_data_room_access(p_access_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_startup uuid;
  v_investor_uid uuid;
BEGIN
  SELECT startup_id, investor_id INTO v_startup, v_investor_uid FROM data_room_access WHERE id = p_access_id;
  IF v_startup IS NULL OR NOT public.is_startup_owner_or_creator(v_startup) THEN
    RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501';
  END IF;
  UPDATE data_room_access SET status = 'revoked' WHERE id = p_access_id;
  -- Let the investor ask again later.
  DELETE FROM data_room_requests r
  USING profiles p
  WHERE r.startup_id = v_startup AND r.investor_id = p.id AND p.user_id = v_investor_uid;
END;
$$;

-- People the founder shares the room with, with names (data_room_access keys
-- on auth ids, which clients cannot join to profiles themselves).
CREATE OR REPLACE FUNCTION public.list_data_room_access(p_startup_id uuid)
RETURNS TABLE (
  access_id uuid,
  investor_profile_id uuid,
  investor_name text,
  investor_avatar text,
  investor_headline text,
  status text,
  expires_at timestamptz,
  created_at timestamptz,
  last_viewed_at timestamptz,
  views bigint
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT (public.is_startup_owner_or_creator(p_startup_id) OR public.is_startup_admin(p_startup_id) OR public.is_admin()) THEN
    RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
    SELECT a.id, p.id, p.name, p.avatar_url, p.headline,
           CASE WHEN a.status = 'active' AND a.expires_at IS NOT NULL AND a.expires_at <= now() THEN 'expired' ELSE a.status END,
           a.expires_at, a.created_at,
           (SELECT max(l.created_at) FROM document_audit_logs l JOIN startup_documents d ON d.id = l.document_id
             WHERE d.startup_id = p_startup_id AND l.user_id = a.investor_id),
           (SELECT count(*) FROM document_audit_logs l JOIN startup_documents d ON d.id = l.document_id
             WHERE d.startup_id = p_startup_id AND l.user_id = a.investor_id)
    FROM data_room_access a
    JOIN profiles p ON p.user_id = a.investor_id
    WHERE a.startup_id = p_startup_id
    ORDER BY a.created_at DESC;
END;
$$;

-- Document activity for the owner, with names.
CREATE OR REPLACE FUNCTION public.list_data_room_activity(p_startup_id uuid, p_limit integer DEFAULT 50)
RETURNS TABLE (
  id uuid,
  document_name text,
  action text,
  viewer_profile_id uuid,
  viewer_name text,
  created_at timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT (public.is_startup_owner_or_creator(p_startup_id) OR public.is_admin()) THEN
    RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
    SELECT l.id, d.name, l.action, p.id, p.name, l.created_at
    FROM document_audit_logs l
    JOIN startup_documents d ON d.id = l.document_id
    LEFT JOIN profiles p ON p.user_id = l.user_id
    WHERE d.startup_id = p_startup_id
    ORDER BY l.created_at DESC
    LIMIT LEAST(GREATEST(p_limit, 1), 200);
END;
$$;

-- Does the caller (an investor) currently have access to this startup's room?
CREATE OR REPLACE FUNCTION public.my_data_room_access(p_startup_id uuid)
RETURNS TABLE (status text, expires_at timestamptz)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT CASE WHEN a.status = 'active' AND a.expires_at IS NOT NULL AND a.expires_at <= now() THEN 'expired' ELSE a.status END,
         a.expires_at
  FROM data_room_access a
  WHERE a.startup_id = p_startup_id AND a.investor_id = auth.uid();
$$;

REVOKE EXECUTE ON FUNCTION public.grant_data_room_access(uuid, uuid, integer) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.decline_data_room_request(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.revoke_data_room_access(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.list_data_room_access(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.list_data_room_activity(uuid, integer) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.my_data_room_access(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.grant_data_room_access(uuid, uuid, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.decline_data_room_request(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.revoke_data_room_access(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.list_data_room_access(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.list_data_room_activity(uuid, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.my_data_room_access(uuid) TO authenticated;

-- -------------------------------------------------------------
-- 3. Founder -> investor intro requests (pitch_requests.initiated_by)
-- -------------------------------------------------------------
ALTER TABLE public.pitch_requests
  ADD COLUMN IF NOT EXISTS initiated_by text NOT NULL DEFAULT 'investor';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'pitch_requests_initiated_by_check'
  ) THEN
    ALTER TABLE public.pitch_requests
      ADD CONSTRAINT pitch_requests_initiated_by_check CHECK (initiated_by IN ('investor', 'founder'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_pitch_requests_startup_initiated
  ON public.pitch_requests(startup_id, initiated_by, status);

-- Who started a request can never change.
DROP TRIGGER IF EXISTS trg_protect_columns ON public.pitch_requests;
CREATE TRIGGER trg_protect_columns
  BEFORE UPDATE ON public.pitch_requests
  FOR EACH ROW EXECUTE FUNCTION public.prevent_column_changes(
    'investor_id', 'startup_id', 'founder_id', 'message', 'created_at', 'initiated_by'
  );

DROP POLICY IF EXISTS "pitch_requests_insert" ON public.pitch_requests;
CREATE POLICY "pitch_requests_insert"
  ON public.pitch_requests FOR INSERT
  TO authenticated
  WITH CHECK (
    status = 'pending'
    AND response IS NULL
    AND responded_at IS NULL
    AND EXISTS (
      SELECT 1 FROM public.startups s
      WHERE s.id = pitch_requests.startup_id AND s.owner_id = pitch_requests.founder_id
    )
    AND (
      (
        initiated_by = 'investor'
        AND investor_id = (SELECT public.auth_profile_id())
        AND (SELECT public.current_profile_role()) IN ('investor', 'admin')
      )
      OR (
        initiated_by = 'founder'
        AND founder_id = (SELECT public.auth_profile_id())
        AND EXISTS (
          SELECT 1 FROM public.profiles p
          WHERE p.id = pitch_requests.investor_id AND p.role = 'investor'
        )
      )
    )
  );

-- The side that did not start the request answers it.
DROP POLICY IF EXISTS "pitch_requests_update" ON public.pitch_requests;
CREATE POLICY "pitch_requests_update"
  ON public.pitch_requests FOR UPDATE
  TO authenticated
  USING (
    (initiated_by = 'investor' AND founder_id = (SELECT public.auth_profile_id()))
    OR (initiated_by = 'founder' AND investor_id = (SELECT public.auth_profile_id()))
  )
  WITH CHECK (
    status IN ('pending', 'viewed', 'accepted', 'declined')
    AND (
      (initiated_by = 'investor' AND founder_id = (SELECT public.auth_profile_id()))
      OR (initiated_by = 'founder' AND investor_id = (SELECT public.auth_profile_id()))
    )
  );

-- The side that started it can withdraw it.
DROP POLICY IF EXISTS "pitch_requests_delete" ON public.pitch_requests;
CREATE POLICY "pitch_requests_delete"
  ON public.pitch_requests FOR DELETE
  TO authenticated
  USING (
    (initiated_by = 'investor' AND investor_id = (SELECT public.auth_profile_id()))
    OR (initiated_by = 'founder' AND founder_id = (SELECT public.auth_profile_id()))
  );

-- Rate limits (server side; the client shows the same rules first).
--   Investors: at most 5 unanswered pitch requests.
--   Founders: at most 5 unanswered intro requests per startup, and 15 intro
--   requests per startup in any 30 days.
-- SECURITY INVOKER on purpose: is_privileged_caller() must see the real
-- caller, and RLS already shows the caller every row it needs to count.
CREATE OR REPLACE FUNCTION public.limit_pitch_requests()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF public.is_privileged_caller() THEN
    RETURN NEW;
  END IF;

  IF NEW.initiated_by = 'founder' THEN
    IF (SELECT count(*) FROM pitch_requests
        WHERE startup_id = NEW.startup_id AND initiated_by = 'founder' AND status = 'pending') >= 5 THEN
      RAISE EXCEPTION 'You have 5 intro requests waiting for a reply. Withdraw one or wait for investors to respond.'
        USING ERRCODE = 'P0001', HINT = 'LIMIT_EXCEEDED';
    END IF;
    IF (SELECT count(*) FROM pitch_requests
        WHERE startup_id = NEW.startup_id AND initiated_by = 'founder'
          AND created_at > now() - interval '30 days') >= 15 THEN
      RAISE EXCEPTION 'You can send up to 15 intro requests every 30 days. Try again later.'
        USING ERRCODE = 'P0001', HINT = 'LIMIT_EXCEEDED';
    END IF;
  ELSE
    IF (SELECT count(*) FROM pitch_requests
        WHERE investor_id = NEW.investor_id AND initiated_by = 'investor' AND status = 'pending') >= 5 THEN
      RAISE EXCEPTION 'You have 5 pitch requests waiting for a reply. Withdraw one or wait for founders to respond.'
        USING ERRCODE = 'P0001', HINT = 'LIMIT_EXCEEDED';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_limit_pitch_requests ON public.pitch_requests;
CREATE TRIGGER trg_limit_pitch_requests
  BEFORE INSERT ON public.pitch_requests
  FOR EACH ROW EXECUTE FUNCTION public.limit_pitch_requests();

CREATE OR REPLACE FUNCTION public.notify_pitch_request()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_investor_name text;
  v_founder_name  text;
  v_startup_name  text;
BEGIN
  SELECT name INTO v_investor_name FROM profiles WHERE id = NEW.investor_id;
  SELECT name INTO v_founder_name  FROM profiles WHERE id = NEW.founder_id;
  SELECT name INTO v_startup_name  FROM startups WHERE id = NEW.startup_id;

  IF NEW.initiated_by = 'founder' THEN
    PERFORM create_notification(
      NEW.investor_id,
      'pitch_request_received',
      COALESCE(v_founder_name, 'A founder') || ' of ' || COALESCE(v_startup_name, 'a startup') || ' asked for an intro',
      COALESCE(NULLIF(LEFT(NEW.message, 200), ''), 'Open their investor profile and reply to the request.'),
      jsonb_build_object(
        'pitch_request_id', NEW.id,
        'founder_id', NEW.founder_id,
        'startup_id', NEW.startup_id,
        'initiated_by', 'founder',
        'link', '/pitch-requests'
      )
    );
  ELSE
    PERFORM create_notification(
      NEW.founder_id,
      'pitch_request_received',
      COALESCE(v_investor_name, 'An investor') || ' wants to hear your pitch',
      'An investor is interested in ' || COALESCE(v_startup_name, 'your startup') || '. Review their request and respond.',
      jsonb_build_object(
        'pitch_request_id', NEW.id,
        'investor_id', NEW.investor_id,
        'startup_id', NEW.startup_id,
        'initiated_by', 'investor',
        'link', '/pitch-requests'
      )
    );
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.notify_pitch_response()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_startup_name  text;
  v_investor_name text;
BEGIN
  IF NEW.status IN ('accepted', 'declined') AND OLD.status IS DISTINCT FROM NEW.status THEN
    SELECT name INTO v_startup_name FROM startups WHERE id = NEW.startup_id;

    IF NEW.initiated_by = 'founder' THEN
      SELECT name INTO v_investor_name FROM profiles WHERE id = NEW.investor_id;
      PERFORM create_notification(
        NEW.founder_id,
        'pitch_request_responded',
        CASE NEW.status
          WHEN 'accepted' THEN COALESCE(v_investor_name, 'The investor') || ' accepted your intro request'
          ELSE COALESCE(v_investor_name, 'The investor') || ' declined your intro request'
        END,
        COALESCE(NULLIF(LEFT(NEW.response, 200), ''),
          CASE NEW.status
            WHEN 'accepted' THEN 'Reply in Messages to set up a call.'
            ELSE 'They are not taking this forward right now.'
          END),
        jsonb_build_object(
          'pitch_request_id', NEW.id,
          'startup_id', NEW.startup_id,
          'investor_id', NEW.investor_id,
          'status', NEW.status,
          'initiated_by', 'founder',
          'link', '/pitch-requests'
        )
      );
    ELSE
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
          'initiated_by', 'investor',
          'link', '/pitch-requests'
        )
      );
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_pitch_request_notify ON public.pitch_requests;
CREATE TRIGGER trg_pitch_request_notify
  AFTER INSERT ON public.pitch_requests
  FOR EACH ROW EXECUTE FUNCTION public.notify_pitch_request();

DROP TRIGGER IF EXISTS trg_pitch_response_notify ON public.pitch_requests;
CREATE TRIGGER trg_pitch_response_notify
  AFTER UPDATE OF status ON public.pitch_requests
  FOR EACH ROW EXECUTE FUNCTION public.notify_pitch_response();

-- -------------------------------------------------------------
-- 4. Investor shortlist: pipeline stage + private notes
-- -------------------------------------------------------------
ALTER TABLE public.saved_startups
  ADD COLUMN IF NOT EXISTS pipeline_stage text NOT NULL DEFAULT 'watching',
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'saved_startups_pipeline_stage_check') THEN
    ALTER TABLE public.saved_startups
      ADD CONSTRAINT saved_startups_pipeline_stage_check
      CHECK (pipeline_stage IN ('watching', 'contacted', 'diligence', 'passed', 'invested'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'saved_startups_notes_length_check') THEN
    ALTER TABLE public.saved_startups
      ADD CONSTRAINT saved_startups_notes_length_check CHECK (notes IS NULL OR char_length(notes) <= 2000);
  END IF;
END $$;

DROP TRIGGER IF EXISTS trg_saved_startups_updated_at ON public.saved_startups;
CREATE TRIGGER trg_saved_startups_updated_at
  BEFORE UPDATE ON public.saved_startups
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP POLICY IF EXISTS "saved_startups_update" ON public.saved_startups;
CREATE POLICY "saved_startups_update" ON public.saved_startups FOR UPDATE TO authenticated
  USING (user_id = (SELECT public.auth_profile_id()))
  WITH CHECK (user_id = (SELECT public.auth_profile_id()));
GRANT UPDATE (notes, pipeline_stage) ON public.saved_startups TO authenticated;
