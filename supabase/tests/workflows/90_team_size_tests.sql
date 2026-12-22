-- Tests for 20261222000046_team_size_follows_members.sql. Run by
-- scripts/test-rls.sh after the migration. Rolled back at the end.
BEGIN;
TRUNCATE tests.results;
\set startup '''51000000-0000-0000-0000-000000000001'''
\set carol '''c1000000-0000-0000-0000-00000000000c'''

SELECT tests.count_is('after the migration every count matches the team', $q$ SELECT 1 FROM startups s WHERE team_size <> GREATEST((SELECT count(*) FROM startup_members m WHERE m.startup_id = s.id AND m.status = 'active'), 1) $q$, 0);

DELETE FROM startup_members WHERE startup_id = :startup AND role <> 'owner';
SELECT tests.count_is('only the owner left: 1', $q$ SELECT 1 FROM startups WHERE id = '51000000-0000-0000-0000-000000000001' AND team_size = 1 $q$, 1);
INSERT INTO startup_members (startup_id, user_id, role, status) VALUES (:startup, :carol, 'member', 'invited');
SELECT tests.count_is('an invited person is not counted', $q$ SELECT 1 FROM startups WHERE id = '51000000-0000-0000-0000-000000000001' AND team_size = 1 $q$, 1);
UPDATE startup_members SET status = 'active' WHERE startup_id = :startup AND user_id = :carol;
SELECT tests.count_is('joining counts', $q$ SELECT 1 FROM startups WHERE id = '51000000-0000-0000-0000-000000000001' AND team_size = 2 $q$, 1);
UPDATE startup_members SET status = 'removed' WHERE startup_id = :startup AND user_id = :carol;
SELECT tests.count_is('being removed counts', $q$ SELECT 1 FROM startups WHERE id = '51000000-0000-0000-0000-000000000001' AND team_size = 1 $q$, 1);
DELETE FROM startups WHERE id = :startup;
SELECT tests.count_is('a startup with members can still be deleted', $q$ SELECT 1 FROM startups WHERE id = '51000000-0000-0000-0000-000000000001' $q$, 0);

SELECT CASE WHEN ok THEN ' PASS ' ELSE '*FAIL*' END AS result, name, expected, outcome FROM tests.results ORDER BY seq;
SELECT count(*) FILTER (WHERE ok) AS passed, count(*) FILTER (WHERE NOT ok) AS failed, count(*) AS total FROM tests.results \gset
\echo :passed passed, :failed failed, :total total
DO $$ BEGIN IF EXISTS (SELECT 1 FROM tests.results WHERE NOT ok) THEN RAISE EXCEPTION 'Team size tests failed'; END IF; END $$;

ROLLBACK;
