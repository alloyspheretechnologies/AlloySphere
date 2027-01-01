-- =============================================================
-- AlloySphere Migration 00052: keep the startup score up to date
-- =============================================================
-- Before: the score was only worked out when someone liked or followed a
-- startup, and investor saves were counted in `bookmarks`, which the app does
-- not use (it saves to `saved_startups`).
-- Now: one function holds the formula. The score is worked out again when the
-- startup is created, when a counted profile field changes, when an update is
-- posted or deleted and when someone saves it. The daily job refreshes all of them, so updates older
-- than 30 days stop counting.
-- The weights are unchanged: likes x2, followers x3, filled profile fields x10
-- (name, description, industry, website, logo), updates in 30 days x2,
-- investors who saved it x5. Safe to run more than once.

BEGIN;

CREATE OR REPLACE FUNCTION public.startup_score(p_startup_id uuid)
RETURNS numeric
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT
    (SELECT count(*) FROM startup_likes l WHERE l.startup_id = s.id) * 2
    + (SELECT count(*) FROM startup_followers f WHERE f.startup_id = s.id) * 3
    + num_nonnulls(
        nullif(btrim(s.name), ''), nullif(btrim(s.description), ''), nullif(btrim(s.industry), ''),
        nullif(btrim(s.website), ''), nullif(btrim(s.logo_url), '')
      ) * 10
    + (SELECT count(*) FROM startup_updates u
        WHERE u.startup_id = s.id AND u.created_at > now() - interval '30 days') * 2
    + (SELECT count(*) FROM saved_startups v JOIN profiles p ON p.id = v.user_id
        WHERE v.startup_id = s.id AND p.role = 'investor') * 5
  FROM startups s
  WHERE s.id = p_startup_id;
$$;

CREATE OR REPLACE FUNCTION public.update_startup_ranking(p_startup_id uuid)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  UPDATE startup_rankings
  SET score = startup_score(p_startup_id), updated_at = now()
  WHERE startup_id = p_startup_id
    AND score IS DISTINCT FROM startup_score(p_startup_id);
$$;

CREATE OR REPLACE FUNCTION public.handle_new_startup_ranking()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  INSERT INTO startup_rankings (startup_id, score) VALUES (NEW.id, 0) ON CONFLICT DO NOTHING;
  PERFORM update_startup_ranking(NEW.id);
  RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION public.trigger_update_ranking_on_profile()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  PERFORM update_startup_ranking(NEW.id);
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS on_startup_profile_update_ranking ON public.startups;
CREATE TRIGGER on_startup_profile_update_ranking
  AFTER UPDATE OF name, description, industry, website, logo_url ON public.startups
  FOR EACH ROW EXECUTE FUNCTION public.trigger_update_ranking_on_profile();

DROP TRIGGER IF EXISTS on_startup_update_update_ranking ON public.startup_updates;
CREATE TRIGGER on_startup_update_update_ranking
  AFTER INSERT OR DELETE ON public.startup_updates
  FOR EACH ROW EXECUTE FUNCTION public.trigger_update_ranking_on_like();

DROP TRIGGER IF EXISTS on_startup_save_update_ranking ON public.saved_startups;
CREATE TRIGGER on_startup_save_update_ranking
  AFTER INSERT OR DELETE ON public.saved_startups
  FOR EACH ROW EXECUTE FUNCTION public.trigger_update_ranking_on_like();

CREATE OR REPLACE FUNCTION public.refresh_all_startup_rankings()
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  INSERT INTO startup_rankings (startup_id, score)
  SELECT id, 0 FROM startups ON CONFLICT DO NOTHING;

  WITH ranked AS (
    SELECT x.id, x.new_score, rank() OVER (ORDER BY x.new_score DESC) AS new_rank
    FROM (SELECT s.id, startup_score(s.id) AS new_score FROM startups s) x
  )
  UPDATE startup_rankings r
  SET score = ranked.new_score, rank_position = ranked.new_rank, updated_at = now()
  FROM ranked
  WHERE r.startup_id = ranked.id
    AND (r.score, r.rank_position) IS DISTINCT FROM (ranked.new_score, ranked.new_rank::integer);
$$;

REVOKE EXECUTE ON FUNCTION public.startup_score(uuid), public.update_startup_ranking(uuid),
  public.handle_new_startup_ranking(), public.trigger_update_ranking_on_profile(),
  public.refresh_all_startup_rankings() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.startup_score(uuid), public.update_startup_ranking(uuid),
  public.handle_new_startup_ranking(), public.trigger_update_ranking_on_profile(),
  public.refresh_all_startup_rankings() TO service_role;

SELECT public.refresh_all_startup_rankings();

COMMIT;
