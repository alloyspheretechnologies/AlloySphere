-- Two hiring rules the founder asked for on 1 January 2027.
-- 1. Founder accounts can't apply for roles. They hire; talent applies. An
--    account's role can't change after onboarding, so this can't be worked around.
-- 2. When a role is deleted, its applications go with it. Everyone still
--    waiting for an answer is told, instead of the application vanishing.
-- Safe to run more than once. Changes no existing rows.
BEGIN;

CREATE OR REPLACE FUNCTION public.refuse_founder_applications()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM profiles WHERE id = NEW.applicant_id AND role = 'founder') THEN
    RAISE EXCEPTION 'Founder accounts can''t apply for roles.' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.refuse_founder_applications() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_refuse_founder_applications ON public.applications;
CREATE TRIGGER trg_refuse_founder_applications
  BEFORE INSERT ON public.applications
  FOR EACH ROW EXECUTE FUNCTION public.refuse_founder_applications();

CREATE OR REPLACE FUNCTION public.notify_role_deleted()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  -- Gone already when the whole startup is being deleted.
  v_startup text := (SELECT name FROM startups WHERE id = OLD.startup_id);
BEGIN
  -- The join skips people whose own account is being deleted right now.
  PERFORM create_notification(
    p.id, 'application_updated',
    left('The ' || OLD.title || ' role was removed', 200),
    COALESCE(v_startup, 'The startup') || ' took the role down, so your application is closed. Other roles are still open.',
    jsonb_build_object('link', '/jobs')
  )
  FROM applications a JOIN profiles p ON p.id = a.applicant_id
  WHERE a.opportunity_id = OLD.id AND a.status IN ('applied', 'reviewing', 'interview');
  RETURN OLD;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.notify_role_deleted() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_notify_role_deleted ON public.opportunities;
CREATE TRIGGER trg_notify_role_deleted
  BEFORE DELETE ON public.opportunities
  FOR EACH ROW EXECUTE FUNCTION public.notify_role_deleted();

COMMIT;
