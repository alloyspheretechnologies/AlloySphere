-- =============================================================
-- AlloySphere Migration 00034: Security hardening
-- =============================================================
-- Written against the live schema as inspected on 2026-12-04 (read-only).
-- Idempotent: safe to run more than once. Every statement that touches a
-- table which may not exist in every environment is guarded.
--
-- Fixes (see SECURITY_REPORT.md for details):
--  C1  Any user could make themselves 'admin' by updating profiles.role.
--  C2  Any user could add themselves to any conversation. The messages and
--      participants policies compared a column to itself and the participants
--      policy queried its own table, which raises "infinite recursion" today
--      (so messaging is currently broken for everyone); fixing only the
--      recursion would have exposed every message to every user.
--  C3  SECURITY DEFINER views (application_pipeline_view etc.) bypassed RLS
--      and were readable, even by signed-out visitors, exposing every job
--      application and cover letter.
--  H1  create_notification / refresh_all_startup_rankings / ranking RPCs
--      callable by anyone (spam + phishing emails via the notification
--      webhook).
--  H2  startup_rankings had RLS disabled (anyone could write scores).
--  H3  Applicants could set their own application to 'accepted'; founders
--      could re-point pitch requests; recipients could forge connection
--      requests (no column protection on UPDATE).
--  H4  Data room policies compared profile ids to auth ids (broken), and
--      investors with access could read 'internal' documents.
--  H5  Storage: any signed-in user could read every resume/certification
--      (profile_documents) and every startup document, and anyone could
--      upload into startup_documents. Pitch decks were readable by anyone
--      who "saved" a startup.
--  M1  Profiles and investor profiles were readable by signed-out visitors.
--  M2  Functions had a mutable search_path.
-- =============================================================

BEGIN;

-- -------------------------------------------------------------
-- 0. Helper functions (fixed search_path, SECURITY DEFINER only where needed)
-- -------------------------------------------------------------

-- True for trusted callers: service_role (server code / edge functions with
-- the service key), postgres and other internal roles, and SECURITY DEFINER
-- functions (which run as their owner). False for anon/authenticated clients.
CREATE OR REPLACE FUNCTION public.is_privileged_caller()
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT current_user NOT IN ('anon', 'authenticated');
$$;

CREATE OR REPLACE FUNCTION public.try_uuid(p_text text)
RETURNS uuid
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public, pg_temp
AS $$
BEGIN
  RETURN p_text::uuid;
EXCEPTION WHEN others THEN
  RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION public.is_startup_owner(p_startup_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.startup_members
    WHERE startup_id = p_startup_id
      AND user_id = public.auth_profile_id()
      AND role = 'owner'
      AND status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_conversation_participant(p_conversation_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.conversation_participants
    WHERE conversation_id = p_conversation_id
      AND user_id = public.auth_profile_id()
  );
$$;

-- -------------------------------------------------------------
-- 1. Fix search_path on every app function in public (lint 0011)
-- -------------------------------------------------------------
DO $$
DECLARE r record;
BEGIN
  FOR r IN
    SELECT p.oid::regprocedure AS sig
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.prokind = 'f'
      AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.objid = p.oid AND d.deptype = 'e')
  LOOP
    EXECUTE format('ALTER FUNCTION %s SET search_path = public, pg_temp', r.sig);
  END LOOP;
END $$;

-- -------------------------------------------------------------
-- 2. Generic "these columns may not change" trigger for client updates
-- -------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.prevent_column_changes()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  col text;
  old_row jsonb := to_jsonb(OLD);
  new_row jsonb := to_jsonb(NEW);
BEGIN
  IF public.is_privileged_caller() THEN
    RETURN NEW;
  END IF;
  FOREACH col IN ARRAY TG_ARGV LOOP
    IF (old_row -> col) IS DISTINCT FROM (new_row -> col) THEN
      RAISE EXCEPTION 'Column "%" of "%" cannot be changed', col, TG_TABLE_NAME
        USING ERRCODE = '42501';
    END IF;
  END LOOP;
  RETURN NEW;
END;
$$;

DO $$
DECLARE
  spec text[];
  specs text[][] := ARRAY[
    ARRAY['applications',              'applicant_id,opportunity_id,startup_id,applied_at'],
    ARRAY['pitch_requests',            'investor_id,startup_id,founder_id,message,created_at'],
    ARRAY['connection_requests',       'from_user_id,to_user_id'],
    ARRAY['messages',                  'conversation_id,sender_id'],
    ARRAY['startups',                  'owner_id'],
    ARRAY['startup_members',           'startup_id,user_id'],
    ARRAY['conversation_participants', 'conversation_id,user_id'],
    ARRAY['notifications',             'user_id,type,title,body,data'],
    ARRAY['posts',                     'author_id'],
    ARRAY['post_comments',             'author_id,post_id'],
    ARRAY['task_comments',             'author_id,task_id'],
    ARRAY['investor_profiles',         'user_id']
  ];
  cols text;
BEGIN
  FOREACH spec SLICE 1 IN ARRAY specs LOOP
    IF to_regclass('public.' || spec[1]) IS NOT NULL THEN
      SELECT string_agg(quote_literal(c), ', ') INTO cols FROM unnest(string_to_array(spec[2], ',')) AS c;
      EXECUTE format('DROP TRIGGER IF EXISTS trg_protect_columns ON public.%I', spec[1]);
      EXECUTE format(
        'CREATE TRIGGER trg_protect_columns BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.prevent_column_changes(%s)',
        spec[1], cols
      );
    END IF;
  END LOOP;
END $$;

-- -------------------------------------------------------------
-- 3. PROFILES: block privilege escalation (C1) and anonymous reads (M1)
-- -------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.protect_profile_privileges()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF public.is_privileged_caller() THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NEW.role = 'admin' THEN
      RAISE EXCEPTION 'Not allowed to assign the admin role' USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.user_id IS DISTINCT FROM OLD.user_id THEN
    RAISE EXCEPTION 'profiles.user_id cannot be changed' USING ERRCODE = '42501';
  END IF;

  IF NEW.role IS DISTINCT FROM OLD.role THEN
    IF NEW.role = 'admin' OR OLD.role = 'admin' THEN
      RAISE EXCEPTION 'Not allowed to change the admin role' USING ERRCODE = '42501';
    END IF;
    IF COALESCE(OLD.onboarding_complete, false) THEN
      RAISE EXCEPTION 'Role cannot be changed after onboarding' USING ERRCODE = '42501';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_profile_privileges ON public.profiles;
CREATE TRIGGER trg_protect_profile_privileges
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_profile_privileges();

-- Duplicate policies granted to role "public" (includes signed-out visitors).
DROP POLICY IF EXISTS "Profiles are viewable by everyone" ON public.profiles;
DROP POLICY IF EXISTS "Users can insert their own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can delete their own profile" ON public.profiles;

-- Explicit opt-in for public talent pages (same column as migration 00033).
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS is_public boolean NOT NULL DEFAULT false;

DROP POLICY IF EXISTS "profiles_anon_select_public" ON public.profiles;
CREATE POLICY "profiles_anon_select_public"
  ON public.profiles FOR SELECT
  TO anon
  USING (is_public = true AND onboarding_complete = true);

DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
CREATE POLICY "profiles_update_own"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- -------------------------------------------------------------
-- 4. INVESTOR PROFILES: drop broken/anonymous duplicates (M1)
-- -------------------------------------------------------------
DROP POLICY IF EXISTS "Investor profiles are viewable by everyone" ON public.investor_profiles;
DROP POLICY IF EXISTS "Users can insert their own investor profile" ON public.investor_profiles;
DROP POLICY IF EXISTS "Users can update their own investor profile" ON public.investor_profiles;
DROP POLICY IF EXISTS "Users can delete their own investor profile" ON public.investor_profiles;

DROP POLICY IF EXISTS "investor_profiles_update" ON public.investor_profiles;
CREATE POLICY "investor_profiles_update"
  ON public.investor_profiles FOR UPDATE
  TO authenticated
  USING (user_id = public.auth_profile_id())
  WITH CHECK (user_id = public.auth_profile_id());

DROP POLICY IF EXISTS "investor_profiles_delete" ON public.investor_profiles;
CREATE POLICY "investor_profiles_delete"
  ON public.investor_profiles FOR DELETE
  TO authenticated
  USING (user_id = public.auth_profile_id());

-- -------------------------------------------------------------
-- 5. MESSAGING (C2)
-- -------------------------------------------------------------
DROP POLICY IF EXISTS "conversations_select" ON public.conversations;
CREATE POLICY "conversations_select"
  ON public.conversations FOR SELECT
  TO authenticated
  USING (
    created_by = public.auth_profile_id()
    OR public.is_conversation_participant(id)
  );

DROP POLICY IF EXISTS "conv_participants_select" ON public.conversation_participants;
CREATE POLICY "conv_participants_select"
  ON public.conversation_participants FOR SELECT
  TO authenticated
  USING (public.is_conversation_participant(conversation_id));

-- Only the person who created a conversation can add its participants.
DROP POLICY IF EXISTS "conv_participants_insert" ON public.conversation_participants;
CREATE POLICY "conv_participants_insert"
  ON public.conversation_participants FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.conversations c
      WHERE c.id = conversation_participants.conversation_id
        AND c.created_by = public.auth_profile_id()
    )
  );

DROP POLICY IF EXISTS "conv_participants_update" ON public.conversation_participants;
CREATE POLICY "conv_participants_update"
  ON public.conversation_participants FOR UPDATE
  TO authenticated
  USING (user_id = public.auth_profile_id())
  WITH CHECK (user_id = public.auth_profile_id());

DROP POLICY IF EXISTS "messages_select" ON public.messages;
CREATE POLICY "messages_select"
  ON public.messages FOR SELECT
  TO authenticated
  USING (public.is_conversation_participant(messages.conversation_id));

DROP POLICY IF EXISTS "messages_insert" ON public.messages;
CREATE POLICY "messages_insert"
  ON public.messages FOR INSERT
  TO authenticated
  WITH CHECK (
    sender_id = public.auth_profile_id()
    AND public.is_conversation_participant(messages.conversation_id)
  );

DROP POLICY IF EXISTS "messages_update" ON public.messages;
CREATE POLICY "messages_update"
  ON public.messages FOR UPDATE
  TO authenticated
  USING (sender_id = public.auth_profile_id())
  WITH CHECK (sender_id = public.auth_profile_id());

-- -------------------------------------------------------------
-- 6. VIEWS: enforce the caller's RLS (C3)
-- -------------------------------------------------------------
DO $$
DECLARE v text;
BEGIN
  FOREACH v IN ARRAY ARRAY['user_feed_view','startup_dashboard_view','opportunity_listing_view','workspace_overview_view','application_pipeline_view'] LOOP
    IF to_regclass('public.' || v) IS NOT NULL THEN
      EXECUTE format('ALTER VIEW public.%I SET (security_invoker = true)', v);
      EXECUTE format('REVOKE ALL ON public.%I FROM anon, authenticated, PUBLIC', v);
      EXECUTE format('GRANT SELECT ON public.%I TO authenticated', v);
      EXECUTE format('GRANT SELECT ON public.%I TO service_role', v);
    END IF;
  END LOOP;
  IF to_regclass('public.opportunity_listing_view') IS NOT NULL THEN
    GRANT SELECT ON public.opportunity_listing_view TO anon;
  END IF;
END $$;

-- -------------------------------------------------------------
-- 7. STARTUP RANKINGS: enable RLS, read-only to clients (H2)
-- -------------------------------------------------------------
DO $$
BEGIN
  IF to_regclass('public.startup_rankings') IS NOT NULL THEN
    ALTER TABLE public.startup_rankings ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "startup_rankings_select" ON public.startup_rankings;
    CREATE POLICY "startup_rankings_select" ON public.startup_rankings FOR SELECT TO anon, authenticated USING (true);
    REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.startup_rankings FROM anon, authenticated;
  END IF;
END $$;

-- Ranking triggers write to startup_rankings on behalf of the user, so they
-- must run as the owner now that clients cannot write there directly.
DO $$
BEGIN
  IF to_regprocedure('public.handle_new_startup_ranking()') IS NOT NULL THEN
    ALTER FUNCTION public.handle_new_startup_ranking() SECURITY DEFINER;
  END IF;
  IF to_regprocedure('public.trigger_update_ranking_on_like()') IS NOT NULL THEN
    ALTER FUNCTION public.trigger_update_ranking_on_like() SECURITY DEFINER;
  END IF;
END $$;

-- -------------------------------------------------------------
-- 8. RPC exposure: revoke EXECUTE on internal functions (H1)
-- -------------------------------------------------------------
DO $$
DECLARE r record;
BEGIN
  FOR r IN
    SELECT p.oid::regprocedure AS sig, p.proname, t.typname AS rettype
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    JOIN pg_type t ON t.oid = p.prorettype
    WHERE n.nspname = 'public'
      AND p.prokind = 'f'
      AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.objid = p.oid AND d.deptype = 'e')
  LOOP
    -- Trigger functions, notification/ranking writers: never callable by clients.
    IF r.rettype = 'trigger'
       OR r.proname IN ('create_notification', 'refresh_all_startup_rankings', 'update_startup_ranking') THEN
      EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon, authenticated', r.sig);
      EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', r.sig);
    END IF;
  END LOOP;
END $$;

-- Policy helpers: used by RLS for signed-in users only.
DO $$
DECLARE f text;
BEGIN
  FOREACH f IN ARRAY ARRAY[
    'public.auth_profile_id()', 'public.is_admin()', 'public.is_startup_member(uuid)',
    'public.is_startup_admin(uuid)', 'public.is_workspace_member(uuid)', 'public.is_startup_owner(uuid)',
    'public.is_conversation_participant(uuid)'
  ] LOOP
    IF to_regprocedure(f) IS NOT NULL THEN
      EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon', f);
      EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated, service_role', f);
    END IF;
  END LOOP;
END $$;

-- -------------------------------------------------------------
-- 9. APPLICATIONS (H3)
-- -------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.enforce_application_rules()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF public.is_privileged_caller() THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NEW.status IS DISTINCT FROM 'applied' THEN
      RAISE EXCEPTION 'New applications must start as applied' USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF public.is_startup_admin(OLD.startup_id) THEN
      RETURN NEW;  -- hiring team moves applications through review
    ELSIF OLD.applicant_id = public.auth_profile_id() AND NEW.status = 'withdrawn' THEN
      RETURN NEW;  -- applicants may only withdraw
    END IF;
    RAISE EXCEPTION 'Not allowed to change this application status' USING ERRCODE = '42501';
  END IF;

  IF NEW.reviewed_at IS DISTINCT FROM OLD.reviewed_at AND NOT public.is_startup_admin(OLD.startup_id) THEN
    RAISE EXCEPTION 'Not allowed to change reviewed_at' USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_application_rules ON public.applications;
CREATE TRIGGER trg_enforce_application_rules
  BEFORE INSERT OR UPDATE ON public.applications
  FOR EACH ROW EXECUTE FUNCTION public.enforce_application_rules();

DROP POLICY IF EXISTS "applications_insert" ON public.applications;
CREATE POLICY "applications_insert"
  ON public.applications FOR INSERT
  TO authenticated
  WITH CHECK (
    applicant_id = public.auth_profile_id()
    AND EXISTS (
      SELECT 1 FROM public.opportunities o
      WHERE o.id = applications.opportunity_id
        AND o.startup_id = applications.startup_id
        AND o.status = 'open'
    )
  );

DROP POLICY IF EXISTS "applications_update_applicant" ON public.applications;
CREATE POLICY "applications_update_applicant"
  ON public.applications FOR UPDATE
  TO authenticated
  USING (applicant_id = public.auth_profile_id() OR public.is_startup_admin(startup_id))
  WITH CHECK (applicant_id = public.auth_profile_id() OR public.is_startup_admin(startup_id));

-- -------------------------------------------------------------
-- 10. PITCH REQUESTS (H3)
-- -------------------------------------------------------------
DO $$
BEGIN
  IF to_regclass('public.pitch_requests') IS NOT NULL THEN
    DROP POLICY IF EXISTS "pitch_requests_insert" ON public.pitch_requests;
    CREATE POLICY "pitch_requests_insert"
      ON public.pitch_requests FOR INSERT
      TO authenticated
      WITH CHECK (
        investor_id = public.auth_profile_id()
        AND status = 'pending'
        AND EXISTS (
          SELECT 1 FROM public.profiles p
          WHERE p.id = public.auth_profile_id() AND p.role IN ('investor', 'admin')
        )
        AND EXISTS (
          SELECT 1 FROM public.startups s
          WHERE s.id = pitch_requests.startup_id AND s.owner_id = pitch_requests.founder_id
        )
      );

    DROP POLICY IF EXISTS "pitch_requests_update" ON public.pitch_requests;
    CREATE POLICY "pitch_requests_update"
      ON public.pitch_requests FOR UPDATE
      TO authenticated
      USING (founder_id = public.auth_profile_id())
      WITH CHECK (founder_id = public.auth_profile_id() AND status IN ('pending', 'viewed', 'accepted', 'declined'));
  END IF;
END $$;

-- -------------------------------------------------------------
-- 11. CONNECTION REQUESTS / STARTUP MEMBERS
-- -------------------------------------------------------------
DROP POLICY IF EXISTS "conn_requests_update" ON public.connection_requests;
CREATE POLICY "conn_requests_update"
  ON public.connection_requests FOR UPDATE
  TO authenticated
  USING (to_user_id = public.auth_profile_id())
  WITH CHECK (to_user_id = public.auth_profile_id());

-- Startup admins may add/edit members but never create another owner.
DROP POLICY IF EXISTS "startup_members_insert" ON public.startup_members;
CREATE POLICY "startup_members_insert"
  ON public.startup_members FOR INSERT
  TO authenticated
  WITH CHECK (public.is_startup_admin(startup_id) AND role <> 'owner');

DROP POLICY IF EXISTS "startup_members_update" ON public.startup_members;
CREATE POLICY "startup_members_update"
  ON public.startup_members FOR UPDATE
  TO authenticated
  USING (public.is_startup_admin(startup_id) AND role <> 'owner')
  WITH CHECK (public.is_startup_admin(startup_id) AND role <> 'owner');

-- Admins can remove members; anyone can leave; nobody but the platform removes the owner.
DROP POLICY IF EXISTS "startup_members_delete" ON public.startup_members;
CREATE POLICY "startup_members_delete"
  ON public.startup_members FOR DELETE
  TO authenticated
  USING (
    role <> 'owner'
    AND (public.is_startup_admin(startup_id) OR user_id = public.auth_profile_id())
  );

-- -------------------------------------------------------------
-- 12. DATA ROOM (H4)
--   startup_documents.uploaded_by, data_room_access.investor_id/granted_by
--   and document_audit_logs.user_id reference auth.users (auth.uid()).
--   startup_members.user_id references profiles (auth_profile_id()).
-- -------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.has_data_room_access(p_startup_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.data_room_access a
    WHERE a.startup_id = p_startup_id
      AND a.investor_id = auth.uid()
      AND a.status = 'active'
      AND (a.expires_at IS NULL OR a.expires_at > now())
  );
$$;
REVOKE EXECUTE ON FUNCTION public.has_data_room_access(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_data_room_access(uuid) TO authenticated, service_role;

DO $$
BEGIN
  IF to_regclass('public.startup_documents') IS NOT NULL THEN
    DROP POLICY IF EXISTS "Startup members can view all documents" ON public.startup_documents;
    DROP POLICY IF EXISTS "Investors and public access" ON public.startup_documents;
    DROP POLICY IF EXISTS "Owners can manage documents" ON public.startup_documents;
    DROP POLICY IF EXISTS "startup_documents_select" ON public.startup_documents;
    DROP POLICY IF EXISTS "startup_documents_insert" ON public.startup_documents;
    DROP POLICY IF EXISTS "startup_documents_update" ON public.startup_documents;
    DROP POLICY IF EXISTS "startup_documents_delete" ON public.startup_documents;

    CREATE POLICY "startup_documents_select" ON public.startup_documents FOR SELECT TO authenticated
      USING (
        public.is_startup_member(startup_id)
        OR public.is_admin()
        OR is_public = true
        OR (category = 'investor_facing' AND public.has_data_room_access(startup_id))
      );
    CREATE POLICY "startup_documents_insert" ON public.startup_documents FOR INSERT TO authenticated
      WITH CHECK (public.is_startup_admin(startup_id) AND uploaded_by = auth.uid());
    CREATE POLICY "startup_documents_update" ON public.startup_documents FOR UPDATE TO authenticated
      USING (public.is_startup_admin(startup_id))
      WITH CHECK (public.is_startup_admin(startup_id));
    CREATE POLICY "startup_documents_delete" ON public.startup_documents FOR DELETE TO authenticated
      USING (public.is_startup_admin(startup_id));
  END IF;

  IF to_regclass('public.data_room_access') IS NOT NULL THEN
    DROP POLICY IF EXISTS "Owners can manage data room access" ON public.data_room_access;
    DROP POLICY IF EXISTS "Investors can view their own access" ON public.data_room_access;
    DROP POLICY IF EXISTS "data_room_access_select" ON public.data_room_access;
    DROP POLICY IF EXISTS "data_room_access_insert" ON public.data_room_access;
    DROP POLICY IF EXISTS "data_room_access_update" ON public.data_room_access;
    DROP POLICY IF EXISTS "data_room_access_delete" ON public.data_room_access;

    CREATE POLICY "data_room_access_select" ON public.data_room_access FOR SELECT TO authenticated
      USING (investor_id = auth.uid() OR public.is_startup_owner(startup_id) OR public.is_admin());
    CREATE POLICY "data_room_access_insert" ON public.data_room_access FOR INSERT TO authenticated
      WITH CHECK (public.is_startup_owner(startup_id) AND granted_by = auth.uid());
    CREATE POLICY "data_room_access_update" ON public.data_room_access FOR UPDATE TO authenticated
      USING (public.is_startup_owner(startup_id))
      WITH CHECK (public.is_startup_owner(startup_id));
    CREATE POLICY "data_room_access_delete" ON public.data_room_access FOR DELETE TO authenticated
      USING (public.is_startup_owner(startup_id));
  END IF;

  IF to_regclass('public.document_audit_logs') IS NOT NULL THEN
    DROP POLICY IF EXISTS "Users can insert audit logs" ON public.document_audit_logs;
    DROP POLICY IF EXISTS "Owners can view document logs" ON public.document_audit_logs;
    DROP POLICY IF EXISTS "document_audit_logs_insert" ON public.document_audit_logs;
    DROP POLICY IF EXISTS "document_audit_logs_select" ON public.document_audit_logs;

    CREATE POLICY "document_audit_logs_insert" ON public.document_audit_logs FOR INSERT TO authenticated
      WITH CHECK (
        user_id = auth.uid()
        AND EXISTS (SELECT 1 FROM public.startup_documents d WHERE d.id = document_audit_logs.document_id)
      );
    CREATE POLICY "document_audit_logs_select" ON public.document_audit_logs FOR SELECT TO authenticated
      USING (
        public.is_admin()
        OR EXISTS (
          SELECT 1 FROM public.startup_documents d
          WHERE d.id = document_audit_logs.document_id AND public.is_startup_owner(d.startup_id)
        )
      );
  END IF;
END $$;

-- -------------------------------------------------------------
-- 13. WAITLIST: admins only (table had RLS with no policies)
-- -------------------------------------------------------------
DO $$
BEGIN
  IF to_regclass('public.waitlist') IS NOT NULL THEN
    DROP POLICY IF EXISTS "waitlist_admin_select" ON public.waitlist;
    DROP POLICY IF EXISTS "waitlist_admin_update" ON public.waitlist;
    CREATE POLICY "waitlist_admin_select" ON public.waitlist FOR SELECT TO authenticated USING (public.is_admin());
    CREATE POLICY "waitlist_admin_update" ON public.waitlist FOR UPDATE TO authenticated
      USING (public.is_admin()) WITH CHECK (public.is_admin());
  END IF;
END $$;

-- -------------------------------------------------------------
-- 14. STORAGE (H5)
--   App upload paths: profile_documents/<auth uid>/<folder>/<file>
--                     startup_documents/<auth uid>/<folder>/<file>
--                     pitch-decks/<startup id>/<file>
-- -------------------------------------------------------------

-- Can the caller read files in a profile_documents folder owned by p_owner?
-- Yes for the owner, platform admins, and owners/admins of a startup the
-- owner has applied to.
CREATE OR REPLACE FUNCTION public.can_read_profile_documents(p_owner text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT
    p_owner = auth.uid()::text
    OR public.is_admin()
    OR EXISTS (
      SELECT 1
      FROM public.applications a
      JOIN public.profiles p ON p.id = a.applicant_id
      WHERE p.user_id::text = p_owner
        AND public.is_startup_admin(a.startup_id)
    );
$$;

-- Can the caller read files in a startup_documents folder uploaded by p_uploader?
-- Yes for the uploader, platform admins, active members of a startup the
-- uploader belongs to, and investors with active data room access to it.
CREATE OR REPLACE FUNCTION public.can_read_startup_documents(p_uploader text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT
    p_uploader = auth.uid()::text
    OR public.is_admin()
    OR EXISTS (
      SELECT 1
      FROM public.startup_members sm
      JOIN public.profiles p ON p.id = sm.user_id
      WHERE p.user_id::text = p_uploader
        AND sm.status = 'active'
        AND sm.role IN ('owner', 'admin')
        AND (public.is_startup_member(sm.startup_id) OR public.has_data_room_access(sm.startup_id))
    );
$$;

CREATE OR REPLACE FUNCTION public.is_startup_admin_of_any()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.startup_members
    WHERE user_id = public.auth_profile_id()
      AND role IN ('owner', 'admin')
      AND status = 'active'
  );
$$;

REVOKE EXECUTE ON FUNCTION public.can_read_profile_documents(text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.can_read_startup_documents(text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.is_startup_admin_of_any() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_read_profile_documents(text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.can_read_startup_documents(text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_startup_admin_of_any() TO authenticated, service_role;

-- profile_documents
DROP POLICY IF EXISTS "Users can upload their own profile documents" ON storage.objects;
DROP POLICY IF EXISTS "Users can manage their own profile documents" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete their own profile documents" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can view profile documents" ON storage.objects;
DROP POLICY IF EXISTS "profile_documents_insert" ON storage.objects;
DROP POLICY IF EXISTS "profile_documents_update" ON storage.objects;
DROP POLICY IF EXISTS "profile_documents_delete" ON storage.objects;
DROP POLICY IF EXISTS "profile_documents_select" ON storage.objects;

CREATE POLICY "profile_documents_insert" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'profile_documents' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "profile_documents_update" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'profile_documents' AND (storage.foldername(name))[1] = auth.uid()::text)
  WITH CHECK (bucket_id = 'profile_documents' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "profile_documents_delete" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'profile_documents' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "profile_documents_select" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'profile_documents' AND public.can_read_profile_documents((storage.foldername(name))[1]));

-- startup_documents
DROP POLICY IF EXISTS "Users can upload startup documents" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can view startup documents" ON storage.objects;
DROP POLICY IF EXISTS "Owners can delete startup documents" ON storage.objects;
DROP POLICY IF EXISTS "startup_documents_storage_insert" ON storage.objects;
DROP POLICY IF EXISTS "startup_documents_storage_update" ON storage.objects;
DROP POLICY IF EXISTS "startup_documents_storage_delete" ON storage.objects;
DROP POLICY IF EXISTS "startup_documents_storage_select" ON storage.objects;

CREATE POLICY "startup_documents_storage_insert" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'startup_documents'
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND public.is_startup_admin_of_any()
  );
CREATE POLICY "startup_documents_storage_update" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'startup_documents' AND (storage.foldername(name))[1] = auth.uid()::text)
  WITH CHECK (bucket_id = 'startup_documents' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "startup_documents_storage_delete" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'startup_documents' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "startup_documents_storage_select" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'startup_documents' AND public.can_read_startup_documents((storage.foldername(name))[1]));

-- pitch-decks: team members and investors with data room access (not anyone who bookmarked)
DROP POLICY IF EXISTS "pitch_decks_select" ON storage.objects;
CREATE POLICY "pitch_decks_select" ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'pitch-decks'
    AND (
      public.is_startup_member(public.try_uuid((storage.foldername(name))[1]))
      OR public.has_data_room_access(public.try_uuid((storage.foldername(name))[1]))
      OR public.is_admin()
    )
  );

DROP POLICY IF EXISTS "pitch_decks_delete" ON storage.objects;
CREATE POLICY "pitch_decks_delete" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'pitch-decks' AND public.is_startup_admin(public.try_uuid((storage.foldername(name))[1])));

-- Size and type limits for private document buckets (enforced by Storage).
UPDATE storage.buckets
SET file_size_limit = 20971520,
    allowed_mime_types = ARRAY[
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'image/png',
      'image/jpeg'
    ]
WHERE id IN ('profile_documents', 'startup_documents');

COMMIT;
