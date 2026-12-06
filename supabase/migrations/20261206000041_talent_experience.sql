-- =============================================================
-- AlloySphere Migration 00041: Talent experience
--   1. Pay range on roles (salary_min / salary_max / currency / period)
--   2. Role title quality check (stops junk titles like "C")
--   3. Founder note on applications (a short message to the applicant)
--   4. opportunity_listing_view rebuilt so it carries the new columns
--
-- Safe to re-run. Apply in the Supabase SQL Editor (not `db push`).
-- Run database/fix-live-role-typos-2026-12-06.sql (project files) FIRST.
-- The title check is NOT VALID: adding it never fails on old rows, but
-- Postgres still checks it whenever a row is updated, so the live role
-- titled "C" must be fixed or closed before this runs.
-- =============================================================

-- -------------------------------------------------------------
-- 1. Pay range on roles
-- -------------------------------------------------------------
ALTER TABLE public.opportunities
  ADD COLUMN IF NOT EXISTS salary_min      integer,
  ADD COLUMN IF NOT EXISTS salary_max      integer,
  ADD COLUMN IF NOT EXISTS salary_currency text DEFAULT 'INR',
  ADD COLUMN IF NOT EXISTS salary_period   text DEFAULT 'year';

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'opportunities_salary_valid') THEN
    ALTER TABLE public.opportunities
      ADD CONSTRAINT opportunities_salary_valid CHECK (
        (salary_min IS NULL OR salary_min >= 0)
        AND (salary_max IS NULL OR salary_max >= 0)
        AND (salary_min IS NULL OR salary_max IS NULL OR salary_max >= salary_min)
        AND (salary_period IS NULL OR salary_period IN ('month', 'year'))
        AND (salary_currency IS NULL OR salary_currency ~ '^[A-Z]{3}$')
      );
  END IF;
END $$;

-- -------------------------------------------------------------
-- 2. Role title quality
--    At least 4 characters after trimming, at most 100, and at least one
--    word of 3+ letters. Mirrors validateRoleTitle() in lib/validation/role.ts.
-- -------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'opportunities_title_quality') THEN
    ALTER TABLE public.opportunities
      ADD CONSTRAINT opportunities_title_quality CHECK (
        char_length(btrim(title)) BETWEEN 4 AND 100
        AND title ~ '[[:alpha:]]{3,}'
      ) NOT VALID;
  END IF;
END $$;

-- -------------------------------------------------------------
-- 3. Founder note on applications
-- -------------------------------------------------------------
ALTER TABLE public.applications
  ADD COLUMN IF NOT EXISTS founder_note    text,
  ADD COLUMN IF NOT EXISTS founder_note_at timestamptz;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'applications_founder_note_length') THEN
    ALTER TABLE public.applications
      ADD CONSTRAINT applications_founder_note_length
      CHECK (founder_note IS NULL OR char_length(founder_note) <= 1000);
  END IF;
END $$;

-- Only the hiring team may write the note (same trigger that guards status).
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
    IF NEW.founder_note IS NOT NULL THEN
      RAISE EXCEPTION 'Applicants cannot set a founder note' USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;

  IF (NEW.founder_note IS DISTINCT FROM OLD.founder_note
      OR NEW.founder_note_at IS DISTINCT FROM OLD.founder_note_at)
     AND NOT public.is_startup_admin(OLD.startup_id) THEN
    RAISE EXCEPTION 'Not allowed to change the founder note' USING ERRCODE = '42501';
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

-- The status notification now carries the founder's note when there is one.
-- Same as 00037 apart from the note lines.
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
    RETURN NEW;
  END IF;

  IF NEW.founder_note IS NOT NULL
     AND btrim(NEW.founder_note) <> ''
     AND NEW.founder_note IS DISTINCT FROM OLD.founder_note THEN
    v_body := v_body || E'\n\nMessage from ' || v_startup_name || ': ' || left(btrim(NEW.founder_note), 500);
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

-- -------------------------------------------------------------
-- 4. Rebuild opportunity_listing_view (o.* is frozen at creation time,
--    so the new columns only appear after a rebuild). Keeps the
--    security_invoker setting and grants from 00034.
-- -------------------------------------------------------------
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
