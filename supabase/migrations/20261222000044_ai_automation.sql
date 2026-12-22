-- =============================================================
-- 20261222000044 AI automation
--
--   1. ai_actions: drafts an AI prepared, waiting for the person's approval,
--      and approve_ai_action(), which carries one out as that person
--   2. ai_settings: talent auto-apply rules and the investor report switch
--   3. autopilot_apply(): sends an application within those rules
--   4. pitch_reports: AI reports on pitches, private to the investor
--   5. mcp_*: OAuth clients, sign-in requests and connections for the
--      Claude / Codex connector (/api/mcp)
--
-- An AI connection can only create rows in ai_actions. Publishing, hiring
-- decisions and pitches happen in approve_ai_action(), which runs with the
-- signed-in person's own permissions, so every existing policy, limit and
-- notification trigger still applies.
--
-- Safe to re-run. Apply in the Supabase SQL Editor (not `db push`),
-- after 20261210000043. Apply BEFORE deploying the code that uses it.
-- =============================================================

ALTER TYPE public.notification_type ADD VALUE IF NOT EXISTS 'auto_applied';
ALTER TYPE public.notification_type ADD VALUE IF NOT EXISTS 'ai_drafts_ready';

-- -------------------------------------------------------------
-- 1. Drafts waiting for approval
-- -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.ai_actions (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id   uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  startup_id   uuid REFERENCES public.startups(id) ON DELETE CASCADE,
  kind         text NOT NULL CHECK (kind IN ('startup_update', 'job_post', 'application_decision', 'investor_pitch', 'job_application')),
  payload      jsonb NOT NULL CHECK (jsonb_typeof(payload) = 'object' AND pg_column_size(payload) < 32768),
  summary      text NOT NULL CHECK (char_length(summary) BETWEEN 1 AND 300),
  source       text NOT NULL CHECK (source IN ('connector', 'autopilot')),
  client_name  text CHECK (char_length(client_name) <= 100),
  status       text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  result       jsonb,
  created_at   timestamptz NOT NULL DEFAULT now(),
  expires_at   timestamptz NOT NULL DEFAULT now() + interval '14 days',
  decided_at   timestamptz
);
CREATE INDEX IF NOT EXISTS idx_ai_actions_profile ON public.ai_actions(profile_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ai_actions_startup ON public.ai_actions(startup_id);
-- Two auto-apply runs at once can't draft the same role twice.
CREATE UNIQUE INDEX IF NOT EXISTS uniq_ai_actions_pending_application
  ON public.ai_actions(profile_id, (payload->>'opportunity_id'))
  WHERE kind = 'job_application' AND status = 'pending';

ALTER TABLE public.ai_actions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "ai_actions_select" ON public.ai_actions;
DROP POLICY IF EXISTS "ai_actions_update" ON public.ai_actions;
CREATE POLICY "ai_actions_select" ON public.ai_actions FOR SELECT TO authenticated
  USING (profile_id = (SELECT public.auth_profile_id()));
CREATE POLICY "ai_actions_update" ON public.ai_actions FOR UPDATE TO authenticated
  USING (profile_id = (SELECT public.auth_profile_id()))
  WITH CHECK (profile_id = (SELECT public.auth_profile_id()));
-- Only the server (service role) creates drafts. People can edit, approve or
-- reject their own; nobody deletes them, because the weekly auto-apply limit
-- counts these rows.
REVOKE ALL ON public.ai_actions FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.ai_actions TO authenticated;
GRANT UPDATE (payload, summary, status, result, decided_at) ON public.ai_actions TO authenticated;
GRANT ALL ON public.ai_actions TO service_role;

-- A decided draft is a record: it can't be changed or reopened.
CREATE OR REPLACE FUNCTION public.guard_ai_action()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF OLD.status <> 'pending' AND NOT public.is_privileged_caller() THEN
    RAISE EXCEPTION 'This draft was already %', OLD.status USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_guard_ai_action ON public.ai_actions;
CREATE TRIGGER trg_guard_ai_action
  BEFORE UPDATE ON public.ai_actions
  FOR EACH ROW EXECUTE FUNCTION public.guard_ai_action();

-- Carries out one draft. SECURITY INVOKER on purpose: the inserts below are
-- checked against the caller's own policies. All or nothing: if the insert
-- is refused, the draft stays pending.
CREATE OR REPLACE FUNCTION public.approve_ai_action(p_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_me     uuid := public.auth_profile_id();
  a        ai_actions%ROWTYPE;
  p        jsonb;
  v_id     uuid;
  v_result jsonb;
BEGIN
  IF v_me IS NULL THEN
    RAISE EXCEPTION 'Please sign in' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO a FROM ai_actions WHERE id = p_id AND profile_id = v_me FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Draft not found' USING ERRCODE = 'P0002';
  END IF;
  IF a.status <> 'pending' THEN
    RAISE EXCEPTION 'This draft was already %', a.status USING ERRCODE = 'P0001';
  END IF;
  IF a.expires_at <= now() THEN
    RAISE EXCEPTION 'This draft has expired. Ask your AI for a fresh one.' USING ERRCODE = 'P0001';
  END IF;
  p := a.payload;

  IF a.kind = 'startup_update' THEN
    INSERT INTO startup_updates (startup_id, author_id, title, content, update_type)
    VALUES (a.startup_id, v_me, p->>'title', p->>'content', COALESCE(p->>'update_type', 'general_update'))
    RETURNING id INTO v_id;
    v_result := jsonb_build_object('startup_update_id', v_id);
    IF COALESCE((p->>'share_to_feed')::boolean, true) THEN
      INSERT INTO posts (author_id, startup_id, type, content)
      VALUES (v_me, a.startup_id, COALESCE(p->>'update_type', 'general_update')::post_type,
              (p->>'title') || E'\n\n' || (p->>'content'))
      RETURNING id INTO v_id;
      v_result := v_result || jsonb_build_object('post_id', v_id);
    END IF;

  ELSIF a.kind = 'job_post' THEN
    INSERT INTO opportunities (
      startup_id, title, description, required_skills, commitment, location, experience_level, equity_range,
      salary_min, salary_max, salary_currency, salary_period, pay_unpaid, status
    ) VALUES (
      a.startup_id, p->>'title', p->>'description',
      ARRAY(SELECT jsonb_array_elements_text(COALESCE(p->'required_skills', '[]'::jsonb))),
      (p->>'commitment')::opportunity_type, COALESCE(NULLIF(p->>'location', ''), 'Remote'),
      NULLIF(p->>'experience_level', ''), NULLIF(p->>'equity_range', ''),
      (p->>'salary_min')::integer, (p->>'salary_max')::integer, 'INR',
      COALESCE(p->>'salary_period', 'year'), COALESCE((p->>'unpaid')::boolean, false), 'open'
    ) RETURNING id INTO v_id;
    v_result := jsonb_build_object('opportunity_id', v_id);

  ELSIF a.kind = 'application_decision' THEN
    UPDATE applications
    SET status = (p->>'status')::application_status,
        reviewed_at = now(),
        founder_note = COALESCE(NULLIF(p->>'note', ''), founder_note),
        founder_note_at = CASE WHEN NULLIF(p->>'note', '') IS NULL THEN founder_note_at ELSE now() END
    WHERE id = (p->>'application_id')::uuid
      AND startup_id = a.startup_id
      AND status NOT IN ('withdrawn', 'accepted', 'rejected')
      AND p->>'status' IN ('reviewing', 'interview', 'accepted', 'rejected')
    RETURNING id INTO v_id;
    IF v_id IS NULL THEN
      RAISE EXCEPTION 'This application was withdrawn or already decided' USING ERRCODE = 'P0001';
    END IF;
    v_result := jsonb_build_object('application_id', v_id);

  ELSIF a.kind = 'investor_pitch' THEN
    INSERT INTO pitch_requests (startup_id, founder_id, investor_id, message, initiated_by)
    VALUES (a.startup_id, v_me, (p->>'investor_id')::uuid, p->>'message', 'founder')
    RETURNING id INTO v_id;
    IF COALESCE((p->>'share_data_room')::boolean, false) THEN
      PERFORM grant_data_room_access(a.startup_id, (p->>'investor_id')::uuid, 30);
    END IF;
    v_result := jsonb_build_object('pitch_request_id', v_id);

  ELSIF a.kind = 'job_application' THEN
    INSERT INTO applications (opportunity_id, applicant_id, startup_id, cover_letter, metadata)
    SELECT o.id, v_me, o.startup_id, p->>'note',
           jsonb_build_object('source', 'ai_draft', 'match_score', p->'match_score')
    FROM opportunities o
    WHERE o.id = (p->>'opportunity_id')::uuid AND o.status = 'open'
    RETURNING id INTO v_id;
    IF v_id IS NULL THEN
      RAISE EXCEPTION 'This role is no longer open' USING ERRCODE = 'P0001';
    END IF;
    v_result := jsonb_build_object('application_id', v_id);
  END IF;

  UPDATE ai_actions SET status = 'approved', result = v_result, decided_at = now() WHERE id = a.id;
  RETURN v_result;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.approve_ai_action(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.approve_ai_action(uuid) TO authenticated;

-- -------------------------------------------------------------
-- 2. Settings (everything is off until the person turns it on)
-- -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.ai_settings (
  profile_id            uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  -- Investors: write a report as soon as they open a new pitch.
  auto_report           boolean NOT NULL DEFAULT false,
  -- Talent: off = by hand, draft = AI prepares and they approve, auto = AI sends.
  apply_mode            text NOT NULL DEFAULT 'off' CHECK (apply_mode IN ('off', 'draft', 'auto')),
  apply_min_score       integer NOT NULL DEFAULT 75 CHECK (apply_min_score BETWEEN 60 AND 100),
  apply_weekly_limit    integer NOT NULL DEFAULT 5 CHECK (apply_weekly_limit BETWEEN 1 AND 10),
  apply_commitments     text[] NOT NULL DEFAULT '{}' CHECK (cardinality(apply_commitments) <= 5),
  apply_include_unpaid  boolean NOT NULL DEFAULT false,
  apply_note            text CHECK (char_length(apply_note) <= 1500),
  apply_last_run_at     timestamptz,
  updated_at            timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_ai_settings_apply ON public.ai_settings(apply_last_run_at NULLS FIRST) WHERE apply_mode <> 'off';

ALTER TABLE public.ai_settings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "ai_settings_select" ON public.ai_settings;
DROP POLICY IF EXISTS "ai_settings_insert" ON public.ai_settings;
DROP POLICY IF EXISTS "ai_settings_update" ON public.ai_settings;
CREATE POLICY "ai_settings_select" ON public.ai_settings FOR SELECT TO authenticated
  USING (profile_id = (SELECT public.auth_profile_id()));
CREATE POLICY "ai_settings_insert" ON public.ai_settings FOR INSERT TO authenticated
  WITH CHECK (profile_id = (SELECT public.auth_profile_id()));
CREATE POLICY "ai_settings_update" ON public.ai_settings FOR UPDATE TO authenticated
  USING (profile_id = (SELECT public.auth_profile_id()))
  WITH CHECK (profile_id = (SELECT public.auth_profile_id()));
REVOKE ALL ON public.ai_settings FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.ai_settings TO authenticated;
GRANT ALL ON public.ai_settings TO service_role;

DROP TRIGGER IF EXISTS trg_ai_settings_updated_at ON public.ai_settings;
CREATE TRIGGER trg_ai_settings_updated_at
  BEFORE UPDATE ON public.ai_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -------------------------------------------------------------
-- 3. Auto-apply. The rules are checked here again, under a lock, so two
--    runs at once can't go over the weekly limit.
-- -------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.autopilot_sent_this_week(p_profile_id uuid)
RETURNS integer
LANGUAGE sql
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT count(*)::integer FROM ai_actions
  WHERE profile_id = p_profile_id AND kind = 'job_application' AND source = 'autopilot'
    AND status = 'approved' AND result ? 'auto'
    AND decided_at > now() - interval '7 days';
$$;

CREATE OR REPLACE FUNCTION public.autopilot_apply(
  p_profile_id uuid, p_opportunity_id uuid, p_note text, p_score integer
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  st     ai_settings%ROWTYPE;
  o      record;
  v_app  uuid;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('autopilot:' || p_profile_id::text, 0));

  SELECT s.* INTO st FROM ai_settings s JOIN profiles pr ON pr.id = s.profile_id AND pr.role = 'talent'
  WHERE s.profile_id = p_profile_id;
  IF NOT FOUND OR st.apply_mode <> 'auto' THEN
    RAISE EXCEPTION 'Auto-apply is off' USING ERRCODE = 'P0001';
  END IF;
  IF p_score < st.apply_min_score THEN
    RAISE EXCEPTION 'Below the minimum match score' USING ERRCODE = 'P0001';
  END IF;
  IF public.autopilot_sent_this_week(p_profile_id) >= st.apply_weekly_limit THEN
    RAISE EXCEPTION 'Weekly auto-apply limit reached' USING ERRCODE = 'P0001', HINT = 'LIMIT_EXCEEDED';
  END IF;

  SELECT op.id, op.title, op.startup_id, s.name AS startup_name INTO o
  FROM opportunities op JOIN startups s ON s.id = op.startup_id
  WHERE op.id = p_opportunity_id AND op.status = 'open'
    AND s.status = 'active' AND s.visibility = 'public'
    AND s.owner_id <> p_profile_id
    AND (cardinality(st.apply_commitments) = 0 OR op.commitment::text = ANY (st.apply_commitments))
    AND (st.apply_include_unpaid OR NOT op.pay_unpaid);
  IF NOT FOUND THEN
    RAISE EXCEPTION 'This role does not match the auto-apply rules' USING ERRCODE = 'P0001';
  END IF;

  INSERT INTO applications (opportunity_id, applicant_id, startup_id, cover_letter, metadata)
  VALUES (o.id, p_profile_id, o.startup_id, p_note,
          jsonb_build_object('source', 'autopilot', 'match_score', p_score))
  RETURNING id INTO v_app;

  INSERT INTO ai_actions (profile_id, kind, payload, summary, source, status, result, decided_at)
  VALUES (p_profile_id, 'job_application',
          jsonb_build_object('opportunity_id', o.id, 'note', p_note, 'match_score', p_score,
                             'role_title', o.title, 'startup_name', o.startup_name),
          left('Applied to ' || o.title || ' at ' || o.startup_name, 300),
          'autopilot', 'approved', jsonb_build_object('application_id', v_app, 'auto', true), now());

  PERFORM create_notification(
    p_profile_id, 'auto_applied',
    'Auto-apply sent your application to ' || o.startup_name,
    o.title || ' was a ' || p_score || '% match with your skills. You can read what was sent, or withdraw it, in My Applications.',
    jsonb_build_object('application_id', v_app, 'link', '/applications')
  );
  RETURN v_app;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.autopilot_apply(uuid, uuid, text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.autopilot_apply(uuid, uuid, text, integer) TO service_role;
REVOKE EXECUTE ON FUNCTION public.autopilot_sent_this_week(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.autopilot_sent_this_week(uuid) TO service_role;

-- -------------------------------------------------------------
-- 4. Pitch reports (private to the investor who asked for them)
-- -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.pitch_reports (
  pitch_request_id  uuid PRIMARY KEY REFERENCES public.pitch_requests(id) ON DELETE CASCADE,
  investor_id       uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  report            jsonb NOT NULL CHECK (jsonb_typeof(report) = 'object' AND pg_column_size(report) < 65536),
  created_at        timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_pitch_reports_investor ON public.pitch_reports(investor_id);

ALTER TABLE public.pitch_reports ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pitch_reports_select" ON public.pitch_reports;
DROP POLICY IF EXISTS "pitch_reports_insert" ON public.pitch_reports;
DROP POLICY IF EXISTS "pitch_reports_update" ON public.pitch_reports;
CREATE POLICY "pitch_reports_select" ON public.pitch_reports FOR SELECT TO authenticated
  USING (investor_id = (SELECT public.auth_profile_id()));
CREATE POLICY "pitch_reports_insert" ON public.pitch_reports FOR INSERT TO authenticated
  WITH CHECK (investor_id = (SELECT public.auth_profile_id()) AND EXISTS (
    SELECT 1 FROM public.pitch_requests r WHERE r.id = pitch_request_id AND r.investor_id = pitch_reports.investor_id));
CREATE POLICY "pitch_reports_update" ON public.pitch_reports FOR UPDATE TO authenticated
  USING (investor_id = (SELECT public.auth_profile_id()))
  WITH CHECK (investor_id = (SELECT public.auth_profile_id()) AND EXISTS (
    SELECT 1 FROM public.pitch_requests r WHERE r.id = pitch_request_id AND r.investor_id = pitch_reports.investor_id));
REVOKE ALL ON public.pitch_reports FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.pitch_reports TO authenticated;
GRANT ALL ON public.pitch_reports TO service_role;

-- -------------------------------------------------------------
-- 5. Connector sign-in (OAuth). Service role only: RLS on, no policies.
--    Codes and tokens are stored as SHA-256 hashes, never in clear.
-- -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.mcp_clients (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name           text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 100),
  redirect_uris  text[] NOT NULL CHECK (cardinality(redirect_uris) BETWEEN 1 AND 10),
  created_at     timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.mcp_auth_requests (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id       uuid NOT NULL REFERENCES public.mcp_clients(id) ON DELETE CASCADE,
  redirect_uri    text NOT NULL CHECK (char_length(redirect_uri) <= 2000),
  state           text CHECK (char_length(state) <= 4000),
  code_challenge  text NOT NULL CHECK (char_length(code_challenge) = 43),
  profile_id      uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  code_hash       text UNIQUE,
  created_at      timestamptz NOT NULL DEFAULT now(),
  expires_at      timestamptz NOT NULL DEFAULT now() + interval '30 minutes'
);
CREATE INDEX IF NOT EXISTS idx_mcp_auth_requests_client ON public.mcp_auth_requests(client_id);
CREATE INDEX IF NOT EXISTS idx_mcp_auth_requests_expires ON public.mcp_auth_requests(expires_at);

CREATE TABLE IF NOT EXISTS public.mcp_connections (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id          uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  client_id           uuid NOT NULL REFERENCES public.mcp_clients(id) ON DELETE CASCADE,
  access_hash         text NOT NULL UNIQUE,
  access_expires_at   timestamptz NOT NULL,
  refresh_hash        text NOT NULL UNIQUE,
  refresh_expires_at  timestamptz NOT NULL,
  prev_refresh_hash   text UNIQUE,
  rotated_at          timestamptz,
  last_used_at        timestamptz,
  created_at          timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_mcp_connections_profile ON public.mcp_connections(profile_id);
CREATE INDEX IF NOT EXISTS idx_mcp_connections_client ON public.mcp_connections(client_id);

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['mcp_clients', 'mcp_auth_requests', 'mcp_connections'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC, anon, authenticated', t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', t);
  END LOOP;
END $$;

-- Trigger functions are not API endpoints (same rule as 00043).
REVOKE EXECUTE ON FUNCTION public.guard_ai_action() FROM PUBLIC, anon, authenticated;
