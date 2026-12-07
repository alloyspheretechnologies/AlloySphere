-- Tests for migration 20261206000041_talent_experience.sql.
-- Run after 20_seed.sql and the migration. Uses the seed users:
--   Alice (a0..0a) owns startup Alpha; Bob (b0..0b) applied to Alpha's Engineer role.
TRUNCATE tests.results;

-- Role title quality (as Alice, the startup owner).
SET ROLE authenticated;
SELECT tests.login('a0000000-0000-0000-0000-00000000000a');
SELECT tests.blocked('owner: cannot post a role titled "C"',
  $$INSERT INTO opportunities (startup_id, title, status) VALUES ('51000000-0000-0000-0000-000000000001', 'C', 'open')$$);
SELECT tests.blocked('owner: cannot post a role with no real word',
  $$INSERT INTO opportunities (startup_id, title, status) VALUES ('51000000-0000-0000-0000-000000000001', '1234 !!', 'open')$$);
SELECT tests.allowed('owner: can post a role with pay',
  $$INSERT INTO opportunities (startup_id, title, status, salary_min, salary_max, salary_period)
    VALUES ('51000000-0000-0000-0000-000000000001', 'Backend Engineer', 'open', 600000, 1000000, 'year')$$);
SELECT tests.blocked('owner: max pay below min is refused',
  $$INSERT INTO opportunities (startup_id, title, status, salary_min, salary_max)
    VALUES ('51000000-0000-0000-0000-000000000001', 'Frontend Engineer', 'open', 900000, 100000)$$);

-- Founder note: only the hiring team may write it.
SELECT tests.login('b0000000-0000-0000-0000-00000000000b');
SELECT tests.blocked('applicant: cannot write a founder note on own application',
  $$UPDATE applications SET founder_note = 'I am great' WHERE id = 'a9000000-0000-0000-0000-000000000001'$$);
SELECT tests.allowed('applicant: listing view shows pay columns',
  $$SELECT salary_min FROM opportunity_listing_view WHERE salary_min IS NOT NULL$$);

SELECT tests.login('a0000000-0000-0000-0000-00000000000a');
SELECT tests.allowed('owner: can move to interview with a note',
  $$UPDATE applications SET status = 'interview', founder_note = 'Free for a call on Tuesday?', founder_note_at = now()
    WHERE id = 'a9000000-0000-0000-0000-000000000001'$$);
RESET ROLE;

-- The notification Bob gets carries the note.
INSERT INTO tests.results(name, expected, outcome, ok)
SELECT 'applicant notification includes the founder note', 'note in body',
       coalesce(max(body), 'no notification'),
       coalesce(bool_or(body LIKE '%Free for a call on Tuesday?%'), false)
FROM notifications
WHERE user_id = 'b1000000-0000-0000-0000-00000000000b' AND type = 'application_updated';

-- The rebuilt view keeps its grants (anon reads public roles through it)
-- and still runs with the caller's row-level security.
INSERT INTO tests.results(name, expected, outcome, ok)
SELECT 'view: anon keeps SELECT, security_invoker stays on', 'true',
       (has_table_privilege('anon', 'public.opportunity_listing_view', 'SELECT')
        AND 'security_invoker=true' = ANY(c.reloptions))::text,
       has_table_privilege('anon', 'public.opportunity_listing_view', 'SELECT')
        AND 'security_invoker=true' = ANY(c.reloptions)
FROM pg_class c WHERE c.oid = 'public.opportunity_listing_view'::regclass;

SELECT CASE WHEN ok THEN ' PASS ' ELSE '*FAIL*' END AS result, rpad(name, 62) AS test, expected, outcome
FROM tests.results ORDER BY seq;
SELECT count(*) FILTER (WHERE ok) || ' passed, ' || count(*) FILTER (WHERE NOT ok) || ' failed, ' || count(*) || ' total' AS summary
FROM tests.results;
DO $$ BEGIN
  IF current_setting('strict', true) = '1' AND EXISTS (SELECT 1 FROM tests.results WHERE NOT ok) THEN
    RAISE EXCEPTION 'talent experience tests failed';
  END IF;
END $$;
