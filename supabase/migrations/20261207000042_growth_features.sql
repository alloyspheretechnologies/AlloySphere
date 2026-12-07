-- =============================================================
-- 20261207000042 Growth features
--
--   1. Pay must be stated on new roles (or marked unpaid / equity only)
--   2. Reminders to founders about applicants waiting 5+ days,
--      and a public "usually replies within" figure per startup
--   3. Weekly investor digest of new startups matching their thesis
--   4. Investor-Ready Cohorts: applications, demo day RSVPs, badge
--   5. Startup verification (DPIIT, website, LinkedIn), reviewed by admins
--   6. "Who viewed your startup" for founders
--
-- Safe to re-run. Apply in the Supabase SQL Editor (not `db push`),
-- after 20261206100041 and 20261206000041.
-- Jobs in 2 and 3 run from the daily Vercel cron (/api/cron/daily)
-- with the service role; clients cannot call them.
-- =============================================================

ALTER TYPE public.notification_type ADD VALUE IF NOT EXISTS 'applicant_waiting';
ALTER TYPE public.notification_type ADD VALUE IF NOT EXISTS 'investor_digest';
ALTER TYPE public.notification_type ADD VALUE IF NOT EXISTS 'cohort_update';
ALTER TYPE public.notification_type ADD VALUE IF NOT EXISTS 'verification_update';

-- -------------------------------------------------------------
-- 1. Pay on roles
-- -------------------------------------------------------------
ALTER TABLE public.opportunities
  ADD COLUMN IF NOT EXISTS pay_unpaid boolean NOT NULL DEFAULT false;

-- Checked on INSERT only, so existing roles (and counters that update
-- them) keep working. The app asks for the same thing.
CREATE OR REPLACE FUNCTION public.require_role_pay()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF public.is_privileged_caller() THEN
    RETURN NEW;
  END IF;
  IF NEW.salary_min IS NULL AND NEW.salary_max IS NULL
     AND NOT COALESCE(NEW.pay_unpaid, false)
     AND NEW.commitment::text <> 'equity_only' THEN
    RAISE EXCEPTION 'Add a pay range, or mark the role as unpaid or equity only'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_require_role_pay ON public.opportunities;
CREATE TRIGGER trg_require_role_pay
  BEFORE INSERT ON public.opportunities
  FOR EACH ROW EXECUTE FUNCTION public.require_role_pay();

-- Rebuild the listing view so it carries pay_unpaid (o.* is frozen).
DROP VIEW IF EXISTS public.opportunity_listing_view;
CREATE VIEW public.opportunity_listing_view
WITH (security_invoker = true) AS
SELECT
  o.*,
  s.name AS startup_name,
  s.slug AS startup_slug,
  s.logo_url AS startup_logo,
  s.industry AS startup_industry,
  s.stage AS startup_stage
FROM public.opportunities o
JOIN public.startups s ON s.id = o.startup_id;

REVOKE ALL ON public.opportunity_listing_view FROM anon, authenticated, PUBLIC;
GRANT SELECT ON public.opportunity_listing_view TO anon, authenticated, service_role;

-- -------------------------------------------------------------
-- 2. Applicant reminders and reply speed
-- -------------------------------------------------------------
ALTER TABLE public.applications
  ADD COLUMN IF NOT EXISTS reminder_sent_at timestamptz;

-- One notification per startup owner listing applicants who have waited
-- p_days or more and were not reminded in the last p_days.
CREATE OR REPLACE FUNCTION public.queue_applicant_reminders(p_days integer DEFAULT 5)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  r record;
  v_sent integer := 0;
  v_days integer := GREATEST(COALESCE(p_days, 5), 1);
BEGIN
  FOR r IN
    SELECT s.id AS startup_id, s.name AS startup_name, s.owner_id,
           array_agg(a.id) AS app_ids, count(*) AS waiting,
           max(now()::date - a.applied_at::date) AS oldest_days
    FROM applications a
    JOIN startups s ON s.id = a.startup_id
    WHERE a.status IN ('applied', 'reviewing')
      AND a.applied_at <= now() - make_interval(days => v_days)
      AND (a.reminder_sent_at IS NULL OR a.reminder_sent_at <= now() - make_interval(days => v_days))
      AND s.owner_id IS NOT NULL
      AND s.status = 'active'
    GROUP BY s.id, s.name, s.owner_id
  LOOP
    PERFORM create_notification(
      r.owner_id,
      'applicant_waiting',
      CASE WHEN r.waiting = 1
        THEN '1 applicant is waiting to hear from ' || r.startup_name
        ELSE r.waiting || ' applicants are waiting to hear from ' || r.startup_name END,
      'The oldest applied ' || r.oldest_days || ' days ago. A short yes or no keeps candidates applying to your roles, and your reply time shows on your startup page.',
      jsonb_build_object('startup_id', r.startup_id, 'waiting', r.waiting, 'link', '/workspace/recruitment')
    );
    UPDATE applications SET reminder_sent_at = now() WHERE id = ANY (r.app_ids);
    v_sent := v_sent + 1;
  END LOOP;
  RETURN v_sent;
END;
$$;

-- Public reply speed: how many applications got a decision and the
-- median days it took. Only shown by the app once 3+ have a decision.
CREATE OR REPLACE FUNCTION public.startup_reply_stats(p_startup_ids uuid[])
RETURNS TABLE (startup_id uuid, decided integer, median_days numeric)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT a.startup_id,
         count(*)::integer,
         round((percentile_cont(0.5) WITHIN GROUP (
           ORDER BY EXTRACT(EPOCH FROM (COALESCE(a.reviewed_at, a.updated_at) - a.applied_at)) / 86400.0
         ))::numeric, 1)
  FROM applications a
  JOIN startups s ON s.id = a.startup_id AND s.visibility = 'public'
  WHERE a.startup_id = ANY (p_startup_ids[1:100])
    AND a.status IN ('reviewing', 'interview', 'accepted', 'rejected')
  GROUP BY a.startup_id;
$$;

-- -------------------------------------------------------------
-- 3. Weekly investor digest
-- -------------------------------------------------------------
ALTER TABLE public.investor_profiles
  ADD COLUMN IF NOT EXISTS last_digest_at timestamptz;

CREATE OR REPLACE FUNCTION public.queue_investor_digests()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  r record;
  v_sent integer := 0;
  v_names text;
  v_count integer;
  v_since timestamptz;
BEGIN
  FOR r IN
    SELECT p.id AS profile_id, p.user_id, ip.id AS ip_id,
           COALESCE(ip.preferred_industries, '{}') AS industries,
           COALESCE(ip.preferred_stages::text[], '{}') AS stages,
           ip.last_digest_at
    FROM profiles p
    LEFT JOIN investor_profiles ip ON ip.user_id = p.id
    WHERE p.role = 'investor'
      AND (ip.last_digest_at IS NULL OR ip.last_digest_at <= now() - interval '6 days 12 hours')
  LOOP
    v_since := GREATEST(COALESCE(r.last_digest_at, now() - interval '7 days'), now() - interval '14 days');
    SELECT count(*), string_agg(x.name, ', ' ORDER BY x.fresh DESC)
      INTO v_count, v_names
    FROM (
      SELECT s.name, GREATEST(s.created_at, COALESCE(f.updated_at, s.created_at)) AS fresh
      FROM startups s
      LEFT JOIN startup_fundraising f ON f.startup_id = s.id
      WHERE s.status = 'active' AND s.visibility = 'public'
        AND (s.created_at >= v_since OR f.updated_at >= v_since)
        AND (cardinality(r.industries) = 0 OR s.industry = ANY (r.industries))
        AND (cardinality(r.stages) = 0 OR s.stage::text = ANY (r.stages))
      ORDER BY fresh DESC
      LIMIT 6
    ) x;

    IF COALESCE(v_count, 0) > 0 THEN
      PERFORM create_notification(
        r.profile_id,
        'investor_digest',
        CASE WHEN v_count = 1 THEN '1 startup matching your thesis this week'
             ELSE v_count || ' startups matching your thesis this week' END,
        'New or updated on AlloySphere: ' || v_names || '. Open Discover to read their fundraising profiles and request data room access.',
        jsonb_build_object('count', v_count, 'week', to_char(now(), 'IYYY-IW'), 'link', '/discover?thesis=1')
      );
      v_sent := v_sent + 1;
    END IF;
    IF r.ip_id IS NOT NULL THEN
      UPDATE investor_profiles SET last_digest_at = now() WHERE id = r.ip_id;
    END IF;
  END LOOP;
  RETURN v_sent;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.queue_applicant_reminders(integer) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.queue_investor_digests() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.queue_applicant_reminders(integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.queue_investor_digests() TO service_role;
REVOKE EXECUTE ON FUNCTION public.startup_reply_stats(uuid[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.startup_reply_stats(uuid[]) TO anon, authenticated, service_role;

-- -------------------------------------------------------------
-- 4. Investor-Ready Cohorts
-- -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.cohorts (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug               text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9-]{2,40}$'),
  name               text NOT NULL CHECK (char_length(name) BETWEEN 3 AND 80),
  summary            text CHECK (char_length(summary) <= 600),
  seats              integer CHECK (seats IS NULL OR seats > 0),
  applications_open  boolean NOT NULL DEFAULT true,
  apply_by           date,
  starts_on          date,
  demo_day_at        timestamptz,
  demo_day_url       text CHECK (demo_day_url IS NULL OR demo_day_url ~ '^https://'),
  created_at         timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.cohorts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "cohorts_select" ON public.cohorts;
CREATE POLICY "cohorts_select" ON public.cohorts FOR SELECT TO anon, authenticated USING (true);
GRANT SELECT ON public.cohorts TO anon, authenticated;

-- Proposed Cohort 1 dates; change them here or in the admin page later.
INSERT INTO public.cohorts (slug, name, summary, seats, applications_open, apply_by, starts_on, demo_day_at)
VALUES (
  'cohort-1',
  'Investor-Ready Cohort 1',
  'Four weekly evening sessions to get your profile, metrics and pitch ready, then an online demo day in front of invited investors. Free for Cohort 1.',
  20, true, DATE '2026-12-27', DATE '2027-01-06', TIMESTAMPTZ '2027-01-30 11:00:00+05:30'
)
ON CONFLICT (slug) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.cohort_applications (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cohort_id     uuid NOT NULL REFERENCES public.cohorts(id) ON DELETE CASCADE,
  startup_id    uuid NOT NULL REFERENCES public.startups(id) ON DELETE CASCADE,
  applicant_id  uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  why_now       text NOT NULL CHECK (char_length(why_now) BETWEEN 20 AND 1500),
  biggest_gap   text CHECK (char_length(biggest_gap) <= 600),
  status        text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'waitlisted', 'declined')),
  review_note   text CHECK (char_length(review_note) <= 600),
  created_at    timestamptz NOT NULL DEFAULT now(),
  reviewed_at   timestamptz,
  UNIQUE (cohort_id, startup_id)
);
CREATE INDEX IF NOT EXISTS idx_cohort_applications_startup ON public.cohort_applications(startup_id);

ALTER TABLE public.cohort_applications ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "cohort_applications_select" ON public.cohort_applications;
DROP POLICY IF EXISTS "cohort_applications_insert" ON public.cohort_applications;
DROP POLICY IF EXISTS "cohort_applications_update" ON public.cohort_applications;
DROP POLICY IF EXISTS "cohort_applications_delete" ON public.cohort_applications;
CREATE POLICY "cohort_applications_select" ON public.cohort_applications FOR SELECT TO authenticated
  USING (public.is_startup_owner_or_creator(startup_id) OR public.is_admin());
CREATE POLICY "cohort_applications_insert" ON public.cohort_applications FOR INSERT TO authenticated
  WITH CHECK (
    public.is_startup_owner_or_creator(startup_id)
    AND applicant_id = public.auth_profile_id()
    AND status = 'pending' AND review_note IS NULL AND reviewed_at IS NULL
    AND EXISTS (SELECT 1 FROM public.cohorts c WHERE c.id = cohort_id AND c.applications_open
                AND (c.apply_by IS NULL OR c.apply_by >= (now() AT TIME ZONE 'Asia/Kolkata')::date))
  );
-- Founders may edit their answers while pending; decisions are admin-only.
CREATE POLICY "cohort_applications_update" ON public.cohort_applications FOR UPDATE TO authenticated
  USING ((public.is_startup_owner_or_creator(startup_id) AND status = 'pending') OR public.is_admin())
  WITH CHECK ((public.is_startup_owner_or_creator(startup_id) AND status = 'pending') OR public.is_admin());
CREATE POLICY "cohort_applications_delete" ON public.cohort_applications FOR DELETE TO authenticated
  USING ((public.is_startup_owner_or_creator(startup_id) AND status = 'pending') OR public.is_admin());
GRANT SELECT, INSERT, UPDATE, DELETE ON public.cohort_applications TO authenticated;

-- Founders can't change the decision fields themselves.
CREATE OR REPLACE FUNCTION public.guard_cohort_application()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF public.is_privileged_caller() OR public.is_admin() THEN
    RETURN NEW;
  END IF;
  IF NEW.status IS DISTINCT FROM OLD.status OR NEW.review_note IS DISTINCT FROM OLD.review_note
     OR NEW.reviewed_at IS DISTINCT FROM OLD.reviewed_at OR NEW.cohort_id IS DISTINCT FROM OLD.cohort_id
     OR NEW.startup_id IS DISTINCT FROM OLD.startup_id OR NEW.applicant_id IS DISTINCT FROM OLD.applicant_id THEN
    RAISE EXCEPTION 'Only the AlloySphere team can change this' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_guard_cohort_application ON public.cohort_applications;
CREATE TRIGGER trg_guard_cohort_application
  BEFORE UPDATE ON public.cohort_applications
  FOR EACH ROW EXECUTE FUNCTION public.guard_cohort_application();

CREATE OR REPLACE FUNCTION public.notify_cohort_decision()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_cohort text;
  v_startup text;
BEGIN
  IF NEW.status = OLD.status OR NEW.status = 'pending' THEN
    RETURN NEW;
  END IF;
  SELECT name INTO v_cohort FROM cohorts WHERE id = NEW.cohort_id;
  SELECT name INTO v_startup FROM startups WHERE id = NEW.startup_id;
  PERFORM create_notification(
    NEW.applicant_id,
    'cohort_update',
    CASE NEW.status
      WHEN 'accepted' THEN v_startup || ' is in ' || v_cohort
      WHEN 'waitlisted' THEN v_startup || ' is on the waitlist for ' || v_cohort
      ELSE 'An update on your ' || v_cohort || ' application' END,
    COALESCE(NULLIF(NEW.review_note, ''),
      CASE NEW.status
        WHEN 'accepted' THEN 'Welcome in. Session details and your demo day slot are on the cohort page.'
        WHEN 'waitlisted' THEN 'We will tell you as soon as a seat opens.'
        ELSE 'Thank you for applying. Keep your fundraising profile updated: investors can still find you on Discover.' END),
    jsonb_build_object('cohort_application_id', NEW.id, 'status', NEW.status, 'link', '/cohort')
  );
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_notify_cohort_decision ON public.cohort_applications;
CREATE TRIGGER trg_notify_cohort_decision
  AFTER UPDATE OF status ON public.cohort_applications
  FOR EACH ROW EXECUTE FUNCTION public.notify_cohort_decision();

CREATE TABLE IF NOT EXISTS public.demo_day_rsvps (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cohort_id   uuid NOT NULL REFERENCES public.cohorts(id) ON DELETE CASCADE,
  profile_id  uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (cohort_id, profile_id)
);
ALTER TABLE public.demo_day_rsvps ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "demo_day_rsvps_select" ON public.demo_day_rsvps;
DROP POLICY IF EXISTS "demo_day_rsvps_insert" ON public.demo_day_rsvps;
DROP POLICY IF EXISTS "demo_day_rsvps_delete" ON public.demo_day_rsvps;
CREATE POLICY "demo_day_rsvps_select" ON public.demo_day_rsvps FOR SELECT TO authenticated
  USING (profile_id = public.auth_profile_id() OR public.is_admin());
CREATE POLICY "demo_day_rsvps_insert" ON public.demo_day_rsvps FOR INSERT TO authenticated
  WITH CHECK (profile_id = public.auth_profile_id());
CREATE POLICY "demo_day_rsvps_delete" ON public.demo_day_rsvps FOR DELETE TO authenticated
  USING (profile_id = public.auth_profile_id());
GRANT SELECT, INSERT, DELETE ON public.demo_day_rsvps TO authenticated;

-- Public counts for the cohort page (no names).
CREATE OR REPLACE FUNCTION public.cohort_public_stats(p_slug text)
RETURNS TABLE (applied integer, accepted integer, investors_attending integer)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT
    (SELECT count(*)::integer FROM cohort_applications a WHERE a.cohort_id = c.id),
    (SELECT count(*)::integer FROM cohort_applications a WHERE a.cohort_id = c.id AND a.status = 'accepted'),
    (SELECT count(*)::integer FROM demo_day_rsvps r JOIN profiles p ON p.id = r.profile_id
       WHERE r.cohort_id = c.id AND p.role = 'investor')
  FROM cohorts c WHERE c.slug = p_slug;
$$;

-- Accepted cohort startups, for the public demo day lineup.
CREATE OR REPLACE FUNCTION public.cohort_lineup(p_slug text)
RETURNS TABLE (startup_id uuid, name text, slug text, industry text, stage text, description text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT s.id, s.name, s.slug, s.industry, s.stage::text, LEFT(s.description, 240)
  FROM cohort_applications a
  JOIN cohorts c ON c.id = a.cohort_id AND c.slug = p_slug
  JOIN startups s ON s.id = a.startup_id AND s.visibility = 'public' AND s.status = 'active'
  WHERE a.status = 'accepted'
  ORDER BY s.name;
$$;

-- -------------------------------------------------------------
-- 5. Startup verification
-- -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.startup_verifications (
  startup_id        uuid PRIMARY KEY REFERENCES public.startups(id) ON DELETE CASCADE,
  dpiit_number      text CHECK (dpiit_number IS NULL OR dpiit_number ~ '^DIPP[0-9]{3,8}$'),
  company_website   text CHECK (company_website IS NULL OR company_website ~ '^https?://[^\s]+$'),
  founder_linkedin  text CHECK (founder_linkedin IS NULL OR founder_linkedin ~ '^https://([a-z]+\.)?linkedin\.com/'),
  note              text CHECK (char_length(note) <= 600),
  status            text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'verified', 'rejected')),
  dpiit_verified    boolean NOT NULL DEFAULT false,
  reviewer_note     text CHECK (char_length(reviewer_note) <= 600),
  submitted_at      timestamptz NOT NULL DEFAULT now(),
  reviewed_at       timestamptz
);

ALTER TABLE public.startup_verifications ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "startup_verifications_select" ON public.startup_verifications;
DROP POLICY IF EXISTS "startup_verifications_insert" ON public.startup_verifications;
DROP POLICY IF EXISTS "startup_verifications_update" ON public.startup_verifications;
CREATE POLICY "startup_verifications_select" ON public.startup_verifications FOR SELECT TO authenticated
  USING (public.is_startup_owner_or_creator(startup_id) OR public.is_admin());
CREATE POLICY "startup_verifications_insert" ON public.startup_verifications FOR INSERT TO authenticated
  WITH CHECK (public.is_startup_owner_or_creator(startup_id));
CREATE POLICY "startup_verifications_update" ON public.startup_verifications FOR UPDATE TO authenticated
  USING (public.is_startup_owner_or_creator(startup_id) OR public.is_admin())
  WITH CHECK (public.is_startup_owner_or_creator(startup_id) OR public.is_admin());
GRANT SELECT, INSERT, UPDATE ON public.startup_verifications TO authenticated;

-- A founder's submit or edit always goes back to "pending" for review.
CREATE OR REPLACE FUNCTION public.guard_startup_verification()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF public.is_privileged_caller() OR public.is_admin() THEN
    RETURN NEW;
  END IF;
  NEW.status := 'pending';
  NEW.dpiit_verified := false;
  NEW.reviewer_note := NULL;
  NEW.reviewed_at := NULL;
  NEW.submitted_at := now();
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_guard_startup_verification ON public.startup_verifications;
CREATE TRIGGER trg_guard_startup_verification
  BEFORE INSERT OR UPDATE ON public.startup_verifications
  FOR EACH ROW EXECUTE FUNCTION public.guard_startup_verification();

CREATE OR REPLACE FUNCTION public.notify_verification_decision()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_owner uuid;
  v_name text;
BEGIN
  IF NEW.status = OLD.status OR NEW.status = 'pending' THEN
    RETURN NEW;
  END IF;
  SELECT owner_id, name INTO v_owner, v_name FROM startups WHERE id = NEW.startup_id;
  IF v_owner IS NULL THEN RETURN NEW; END IF;
  PERFORM create_notification(
    v_owner,
    'verification_update',
    CASE WHEN NEW.status = 'verified' THEN v_name || ' is now verified on AlloySphere'
         ELSE 'We could not verify ' || v_name || ' yet' END,
    COALESCE(NULLIF(NEW.reviewer_note, ''),
      CASE WHEN NEW.status = 'verified' THEN 'Investors now see a Verified badge on your startup.'
           ELSE 'Check the details you sent and submit again.' END),
    jsonb_build_object('startup_id', NEW.startup_id, 'status', NEW.status, 'link', '/workspace/settings')
  );
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_notify_verification_decision ON public.startup_verifications;
CREATE TRIGGER trg_notify_verification_decision
  AFTER UPDATE OF status ON public.startup_verifications
  FOR EACH ROW EXECUTE FUNCTION public.notify_verification_decision();

-- Public badges for a list of startups: verified, DPIIT, cohort.
CREATE OR REPLACE FUNCTION public.startup_badges(p_startup_ids uuid[])
RETURNS TABLE (startup_id uuid, verified boolean, dpiit boolean, cohort_name text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT s.id,
         COALESCE(v.status = 'verified', false),
         COALESCE(v.status = 'verified' AND v.dpiit_verified, false),
         (SELECT c.name FROM cohort_applications a JOIN cohorts c ON c.id = a.cohort_id
            WHERE a.startup_id = s.id AND a.status = 'accepted'
            ORDER BY c.starts_on DESC NULLS LAST LIMIT 1)
  FROM startups s
  LEFT JOIN startup_verifications v ON v.startup_id = s.id
  WHERE s.id = ANY (p_startup_ids[1:200]) AND s.visibility = 'public';
$$;

REVOKE EXECUTE ON FUNCTION public.startup_badges(uuid[]) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.cohort_public_stats(text) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.cohort_lineup(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.startup_badges(uuid[]) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.cohort_public_stats(text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.cohort_lineup(text) TO anon, authenticated, service_role;

-- -------------------------------------------------------------
-- 6. Who viewed your startup
-- -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.startup_profile_views (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  startup_id  uuid NOT NULL REFERENCES public.startups(id) ON DELETE CASCADE,
  viewer_id   uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  viewed_on   date NOT NULL DEFAULT (now() AT TIME ZONE 'Asia/Kolkata')::date,
  views       integer NOT NULL DEFAULT 1,
  last_seen   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (startup_id, viewer_id, viewed_on)
);
CREATE INDEX IF NOT EXISTS idx_startup_profile_views_startup ON public.startup_profile_views(startup_id, viewed_on DESC);
-- No client policies: read and write only through the functions below.
ALTER TABLE public.startup_profile_views ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.startup_profile_views FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.record_startup_view(p_startup_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_me uuid := public.auth_profile_id();
BEGIN
  IF v_me IS NULL OR p_startup_id IS NULL THEN RETURN; END IF;
  -- The team's own visits don't count.
  IF EXISTS (SELECT 1 FROM startups WHERE id = p_startup_id AND owner_id = v_me)
     OR EXISTS (SELECT 1 FROM startup_members WHERE startup_id = p_startup_id AND user_id = v_me AND status = 'active') THEN
    RETURN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM startups WHERE id = p_startup_id AND visibility = 'public') THEN
    RETURN;
  END IF;
  INSERT INTO startup_profile_views (startup_id, viewer_id)
  VALUES (p_startup_id, v_me)
  ON CONFLICT (startup_id, viewer_id, viewed_on)
  DO UPDATE SET views = LEAST(startup_profile_views.views + 1, 1000), last_seen = now();
END;
$$;

CREATE OR REPLACE FUNCTION public.list_startup_viewers(p_startup_id uuid, p_days integer DEFAULT 30)
RETURNS TABLE (
  viewer_id uuid, name text, avatar_url text, headline text, role text,
  firm_name text, views bigint, last_seen timestamptz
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
    SELECT p.id, p.name, p.avatar_url, p.headline, p.role::text,
           ip.firm_name, sum(v.views)::bigint, max(v.last_seen)
    FROM startup_profile_views v
    JOIN profiles p ON p.id = v.viewer_id
    LEFT JOIN investor_profiles ip ON ip.user_id = p.id
    WHERE v.startup_id = p_startup_id
      AND v.viewed_on >= (now() AT TIME ZONE 'Asia/Kolkata')::date - LEAST(GREATEST(COALESCE(p_days, 30), 1), 365)
    GROUP BY p.id, p.name, p.avatar_url, p.headline, p.role, ip.firm_name
    ORDER BY max(v.last_seen) DESC
    LIMIT 200;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.record_startup_view(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.list_startup_viewers(uuid, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_startup_view(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.list_startup_viewers(uuid, integer) TO authenticated;

-- -------------------------------------------------------------
-- 7. Team invite links (so co-founders join and team size stops at 1)
-- -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.startup_invites (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  startup_id  uuid NOT NULL REFERENCES public.startups(id) ON DELETE CASCADE,
  token       uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  role        public.member_role NOT NULL DEFAULT 'member' CHECK (role IN ('admin', 'member')),
  created_by  uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  max_uses    integer NOT NULL DEFAULT 10 CHECK (max_uses BETWEEN 1 AND 50),
  uses        integer NOT NULL DEFAULT 0,
  expires_at  timestamptz NOT NULL DEFAULT now() + interval '14 days',
  revoked     boolean NOT NULL DEFAULT false,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_startup_invites_startup ON public.startup_invites(startup_id);
-- Only through the functions below (tokens are secrets).
ALTER TABLE public.startup_invites ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.startup_invites FROM anon, authenticated;

-- Owner or admin gets (or reuses) an active invite link for a role.
CREATE OR REPLACE FUNCTION public.create_startup_invite(p_startup_id uuid, p_role text DEFAULT 'member')
RETURNS TABLE (token uuid, role text, expires_at timestamptz, uses integer, max_uses integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_me uuid := public.auth_profile_id();
  v_my_role text;
  v_role text := COALESCE(NULLIF(p_role, ''), 'member');
BEGIN
  IF v_role NOT IN ('admin', 'member') THEN
    RAISE EXCEPTION 'Invalid role' USING ERRCODE = '22023';
  END IF;
  SELECT m.role::text INTO v_my_role FROM startup_members m
   WHERE m.startup_id = p_startup_id AND m.user_id = v_me AND m.status = 'active';
  IF v_my_role IS NULL AND EXISTS (SELECT 1 FROM startups s WHERE s.id = p_startup_id AND s.owner_id = v_me) THEN
    v_my_role := 'owner';
  END IF;
  IF v_my_role IS NULL OR v_my_role NOT IN ('owner', 'admin') OR (v_role = 'admin' AND v_my_role <> 'owner') THEN
    RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
    SELECT i.token, i.role::text, i.expires_at, i.uses, i.max_uses FROM startup_invites i
    WHERE i.startup_id = p_startup_id AND i.role::text = v_role AND NOT i.revoked
      AND i.expires_at > now() + interval '1 day' AND i.uses < i.max_uses
    ORDER BY i.created_at DESC LIMIT 1;
  IF FOUND THEN RETURN; END IF;

  RETURN QUERY
    INSERT INTO startup_invites (startup_id, role, created_by)
    VALUES (p_startup_id, v_role::public.member_role, v_me)
    RETURNING startup_invites.token, startup_invites.role::text, startup_invites.expires_at, startup_invites.uses, startup_invites.max_uses;
END;
$$;

-- Revoke every active link for a startup (owner/admin).
CREATE OR REPLACE FUNCTION public.revoke_startup_invites(p_startup_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT (public.is_startup_owner_or_creator(p_startup_id) OR public.is_startup_admin(p_startup_id)) THEN
    RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501';
  END IF;
  UPDATE startup_invites SET revoked = true WHERE startup_id = p_startup_id AND NOT revoked;
END;
$$;

-- What an invite link points to (shown before joining).
CREATE OR REPLACE FUNCTION public.preview_startup_invite(p_token uuid)
RETURNS TABLE (startup_name text, startup_slug text, role text, valid boolean)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT s.name, s.slug, i.role::text,
         (NOT i.revoked AND i.expires_at > now() AND i.uses < i.max_uses)
  FROM startup_invites i JOIN startups s ON s.id = i.startup_id
  WHERE i.token = p_token;
$$;

-- Join the startup behind an invite link. Returns the startup's slug.
CREATE OR REPLACE FUNCTION public.accept_startup_invite(p_token uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_me uuid := public.auth_profile_id();
  v_inv record;
  v_name text;
  v_slug text;
  v_owner uuid;
  v_my_name text;
BEGIN
  IF v_me IS NULL THEN
    RAISE EXCEPTION 'Sign in first' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v_inv FROM startup_invites WHERE token = p_token FOR UPDATE;
  IF v_inv.id IS NULL OR v_inv.revoked OR v_inv.expires_at <= now() OR v_inv.uses >= v_inv.max_uses THEN
    RAISE EXCEPTION 'This invite link has expired. Ask for a new one.' USING ERRCODE = '22023';
  END IF;
  SELECT name, slug, owner_id INTO v_name, v_slug, v_owner FROM startups WHERE id = v_inv.startup_id;

  IF EXISTS (SELECT 1 FROM startup_members WHERE startup_id = v_inv.startup_id AND user_id = v_me AND status = 'active')
     OR v_owner = v_me THEN
    RETURN v_slug;
  END IF;

  INSERT INTO startup_members (startup_id, user_id, role, status)
  VALUES (v_inv.startup_id, v_me, v_inv.role, 'active')
  ON CONFLICT (startup_id, user_id) DO UPDATE SET status = 'active', role = EXCLUDED.role, joined_at = now();
  UPDATE startup_invites SET uses = uses + 1 WHERE id = v_inv.id;

  SELECT name INTO v_my_name FROM profiles WHERE id = v_me;
  IF v_owner IS NOT NULL THEN
    PERFORM create_notification(
      v_owner, 'member_joined',
      COALESCE(v_my_name, 'Someone') || ' joined ' || v_name,
      'They joined with your invite link.',
      jsonb_build_object('startup_id', v_inv.startup_id, 'member_id', v_me, 'link', '/workspace/team')
    );
  END IF;
  RETURN v_slug;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.create_startup_invite(uuid, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.revoke_startup_invites(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.preview_startup_invite(uuid) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.accept_startup_invite(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_startup_invite(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.revoke_startup_invites(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.preview_startup_invite(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.accept_startup_invite(uuid) TO authenticated;
