-- "Investor saved <startup>" was sent whoever saved the startup, so a founder
-- was told an investor was interested when it was a talent or another founder.
-- Only investors trigger it now. Safe to run more than once.
CREATE OR REPLACE FUNCTION public.trigger_investor_saved_startup()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_owner_id uuid;
  v_startup_name text;
  v_slug text;
  v_name text;
  v_role text;
BEGIN
  SELECT name, role::text INTO v_name, v_role FROM profiles WHERE id = NEW.user_id;
  IF v_role IS DISTINCT FROM 'investor' THEN
    RETURN NEW;
  END IF;

  SELECT owner_id, name, slug INTO v_owner_id, v_startup_name, v_slug FROM startups WHERE id = NEW.startup_id;
  IF v_owner_id IS DISTINCT FROM NEW.user_id THEN
    PERFORM create_notification(
      v_owner_id,
      'investor_interest',
      'Investor saved ' || v_startup_name,
      v_name || ' has saved your startup to their watchlist.',
      jsonb_build_object('startup_id', NEW.startup_id, 'investor_id', NEW.user_id, 'link', '/startup/' || v_slug)
    );
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.trigger_investor_saved_startup() FROM PUBLIC, anon, authenticated;
