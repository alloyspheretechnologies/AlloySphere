-- Tests for 20261222000045_investor_saved_only.sql. Run by scripts/test-rls.sh
-- after the migration. Rolled back at the end.
BEGIN;
TRUNCATE tests.results;
DELETE FROM saved_startups;
DELETE FROM notifications;
UPDATE profiles SET role = 'talent' WHERE id = 'b1000000-0000-0000-0000-00000000000b';
UPDATE profiles SET role = 'investor' WHERE id = 'c1000000-0000-0000-0000-00000000000c';

INSERT INTO saved_startups (user_id, startup_id) VALUES ('b1000000-0000-0000-0000-00000000000b', '51000000-0000-0000-0000-000000000001');
SELECT tests.count_is('talent saves: founder is not told an investor did', $q$ SELECT 1 FROM notifications WHERE type = 'investor_interest' $q$, 0);
INSERT INTO saved_startups (user_id, startup_id) VALUES ('c1000000-0000-0000-0000-00000000000c', '51000000-0000-0000-0000-000000000001');
SELECT tests.count_is('investor saves: founder is told once', $q$ SELECT 1 FROM notifications WHERE type = 'investor_interest' AND user_id = 'a1000000-0000-0000-0000-00000000000a' $q$, 1);

SELECT CASE WHEN ok THEN ' PASS ' ELSE '*FAIL*' END AS result, name, expected, outcome FROM tests.results ORDER BY seq;
SELECT count(*) FILTER (WHERE ok) AS passed, count(*) FILTER (WHERE NOT ok) AS failed, count(*) AS total FROM tests.results \gset
\echo :passed passed, :failed failed, :total total
DO $$ BEGIN IF EXISTS (SELECT 1 FROM tests.results WHERE NOT ok) THEN RAISE EXCEPTION 'Workflow sync tests failed'; END IF; END $$;

ROLLBACK;
