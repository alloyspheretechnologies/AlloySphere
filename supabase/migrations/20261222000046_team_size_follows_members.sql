-- startups.team_size was set to 1 at creation and never changed, so public
-- pages said "1 person" after people joined. It now follows the active
-- members. Safe to run more than once.
BEGIN;

CREATE OR REPLACE FUNCTION public.sync_startup_team_size()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_startup uuid := COALESCE(NEW.startup_id, OLD.startup_id);
BEGIN
  -- Lock first, so two people joining at once are both counted.
  PERFORM 1 FROM startups WHERE id = v_startup FOR NO KEY UPDATE;
  UPDATE startups s
  SET team_size = c.n
  FROM (
    SELECT GREATEST(count(*), 1)::integer AS n
    FROM startup_members
    WHERE startup_id = v_startup AND status = 'active'
  ) c
  WHERE s.id = v_startup AND s.team_size IS DISTINCT FROM c.n;
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.sync_startup_team_size() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_sync_team_size ON public.startup_members;
CREATE TRIGGER trg_sync_team_size
  AFTER INSERT OR DELETE OR UPDATE OF status ON public.startup_members
  FOR EACH ROW EXECUTE FUNCTION public.sync_startup_team_size();

-- Correct the counts that are already wrong.
UPDATE public.startups s
SET team_size = c.n
FROM (
  SELECT st.id, GREATEST(count(m.id), 1)::integer AS n
  FROM public.startups st
  LEFT JOIN public.startup_members m ON m.startup_id = st.id AND m.status = 'active'
  GROUP BY st.id
) c
WHERE s.id = c.id AND s.team_size IS DISTINCT FROM c.n;

COMMIT;
