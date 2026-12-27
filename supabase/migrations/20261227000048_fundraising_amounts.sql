-- Fundraising amounts only for investors the founder approves.
--
-- Until now anyone who picked the investor role could read what a startup
-- raises. Now the table itself opens only for the team, admins and investors
-- with live data room access (which the founder grants, limits and revokes).
-- Everyone who could see the profile before still gets the rest of it through
-- fundraising_profiles(): round, traction, metrics and team, with the deal
-- terms (ask, committed, minimum ticket, instrument, use of funds) left out.
--
-- Safe to run more than once. Changes no existing rows.

BEGIN;

DROP POLICY IF EXISTS "startup_fundraising_select" ON public.startup_fundraising;
CREATE POLICY "startup_fundraising_select" ON public.startup_fundraising FOR SELECT TO authenticated
  USING (
    public.is_startup_member(startup_id)
    OR public.is_startup_owner_or_creator(startup_id)
    OR public.is_admin()
    OR (
      public.has_data_room_access(startup_id)
      AND EXISTS (
        SELECT 1 FROM public.startups s
        WHERE s.id = startup_fundraising.startup_id
          AND s.visibility = 'public' AND s.status = 'active'
      )
    )
  );

CREATE OR REPLACE FUNCTION public.fundraising_profiles(p_startup_ids uuid[])
RETURNS TABLE (
  startup_id uuid, is_raising boolean, round_type text, instrument text, currency text,
  ask_amount numeric, committed_amount numeric, min_ticket numeric,
  one_liner text, traction_summary text, use_of_funds text, team_highlights text,
  monthly_revenue numeric, active_users integer, paying_customers integer, growth_rate_pct numeric,
  runway_months integer, extra_metrics jsonb, founded_year integer, location text, visibility text,
  created_at timestamptz, updated_at timestamptz,
  terms_visible boolean
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
  SELECT
    f.startup_id, f.is_raising, f.round_type,
    CASE WHEN a.terms THEN f.instrument END,
    f.currency,
    CASE WHEN a.terms THEN f.ask_amount END,
    CASE WHEN a.terms THEN f.committed_amount END,
    CASE WHEN a.terms THEN f.min_ticket END,
    f.one_liner, f.traction_summary,
    CASE WHEN a.terms THEN f.use_of_funds END,
    f.team_highlights, f.monthly_revenue, f.active_users, f.paying_customers, f.growth_rate_pct,
    f.runway_months, f.extra_metrics, f.founded_year, f.location, f.visibility,
    f.created_at, f.updated_at,
    a.terms
  FROM startup_fundraising f
  JOIN startups s ON s.id = f.startup_id
  CROSS JOIN LATERAL (
    SELECT is_startup_member(f.startup_id) OR is_startup_owner_or_creator(f.startup_id) OR is_admin() AS team
  ) t
  CROSS JOIN LATERAL (
    SELECT t.team OR has_data_room_access(f.startup_id) AS terms
  ) a
  WHERE f.startup_id = ANY (p_startup_ids[1:200])
    AND auth_profile_id() IS NOT NULL
    AND (
      t.team
      OR (
        s.visibility = 'public' AND s.status = 'active'
        AND (f.visibility = 'signed_in' OR a.terms OR current_profile_role() IN ('investor', 'admin'))
      )
    );
$$;

REVOKE ALL ON FUNCTION public.fundraising_profiles(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fundraising_profiles(uuid[]) TO authenticated;

COMMIT;
