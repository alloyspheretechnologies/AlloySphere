-- Tests for 20270101000052_startup_score.sql. Run by scripts/test-rls.sh after
-- the migration. Rolled back at the end.
BEGIN;
TRUNCATE tests.results;
SET ROLE authenticated;
SELECT tests.login('a0000000-0000-0000-0000-00000000000a');
SELECT tests.allowed('a founder creates a startup', $$INSERT INTO startups (id, owner_id, name, slug, description, industry) VALUES ('5f000000-0000-0000-0000-0000000000f1', 'a1000000-0000-0000-0000-00000000000a', 'Score Co', 'score-co', 'What we do', 'Tech')$$);
SELECT tests.count_is('three filled fields give 30 at once', $q$SELECT 1 FROM startup_rankings WHERE startup_id = '5f000000-0000-0000-0000-0000000000f1' AND score = 30$q$, 1);
SELECT tests.allowed('they add a website and logo', $$UPDATE startups SET website = 'https://x.test', logo_url = 'https://x.test/l.png' WHERE id = '5f000000-0000-0000-0000-0000000000f1'$$);
SELECT tests.count_is('the score becomes 50', $q$SELECT 1 FROM startup_rankings WHERE startup_id = '5f000000-0000-0000-0000-0000000000f1' AND score = 50$q$, 1);
SELECT tests.allowed('they empty the website', $$UPDATE startups SET website = '' WHERE id = '5f000000-0000-0000-0000-0000000000f1'$$);
SELECT tests.count_is('an empty field does not count', $q$SELECT 1 FROM startup_rankings WHERE startup_id = '5f000000-0000-0000-0000-0000000000f1' AND score = 40$q$, 1);
SELECT tests.blocked('members cannot call the score function', $$SELECT startup_score('5f000000-0000-0000-0000-0000000000f1')$$);
SELECT tests.blocked('members cannot refresh all scores', $$SELECT refresh_all_startup_rankings()$$);
RESET ROLE;

INSERT INTO startup_updates (author_id, startup_id, title, content, created_at) VALUES
  ('a1000000-0000-0000-0000-00000000000a', '5f000000-0000-0000-0000-0000000000f1', 'New', 'x', now()),
  ('a1000000-0000-0000-0000-00000000000a', '5f000000-0000-0000-0000-0000000000f1', 'Old', 'x', now() - interval '29 days');
SELECT tests.count_is('two recent updates add 4', $q$SELECT 1 FROM startup_rankings WHERE startup_id = '5f000000-0000-0000-0000-0000000000f1' AND score = 44$q$, 1);
UPDATE startup_updates SET created_at = now() - interval '31 days' WHERE title = 'Old';

UPDATE profiles SET role = 'investor' WHERE id = 'c1000000-0000-0000-0000-00000000000c';
UPDATE profiles SET role = 'talent' WHERE id = 'b1000000-0000-0000-0000-00000000000b';
INSERT INTO saved_startups (user_id, startup_id) VALUES
  ('c1000000-0000-0000-0000-00000000000c', '5f000000-0000-0000-0000-0000000000f1'),
  ('b1000000-0000-0000-0000-00000000000b', '5f000000-0000-0000-0000-0000000000f1');
SELECT tests.count_is('a save by an investor adds 5, one by talent nothing', $q$SELECT 1 FROM startup_rankings WHERE startup_id = '5f000000-0000-0000-0000-0000000000f1' AND score = 47$q$, 1);
UPDATE startup_rankings SET score = 1, rank_position = NULL WHERE startup_id = '5f000000-0000-0000-0000-0000000000f1';
SET ROLE service_role;
SELECT tests.allowed('the daily job refreshes all scores', $$SELECT refresh_all_startup_rankings()$$);
RESET ROLE;
SELECT tests.count_is('the daily job puts a wrong score right', $q$SELECT 1 FROM startup_rankings WHERE startup_id = '5f000000-0000-0000-0000-0000000000f1' AND score = 47$q$, 1);
SELECT tests.count_is('every startup has a place', 'SELECT 1 FROM startups s LEFT JOIN startup_rankings r ON r.startup_id = s.id WHERE r.rank_position IS NULL', 0);
DELETE FROM startup_updates WHERE title = 'New';
SELECT tests.count_is('deleting an update takes 2 off', $q$SELECT 1 FROM startup_rankings WHERE startup_id = '5f000000-0000-0000-0000-0000000000f1' AND score = 45$q$, 1);
SELECT tests.allowed('a startup with updates can be deleted', $$DELETE FROM startups WHERE id = '5f000000-0000-0000-0000-0000000000f1'$$);

SELECT CASE WHEN ok THEN ' PASS ' ELSE '*FAIL*' END AS result, name, expected, outcome FROM tests.results ORDER BY seq;
SELECT count(*) FILTER (WHERE ok) AS passed, count(*) FILTER (WHERE NOT ok) AS failed, count(*) AS total FROM tests.results \gset
\echo :passed passed, :failed failed, :total total
DO $$ BEGIN IF EXISTS (SELECT 1 FROM tests.results WHERE NOT ok) THEN RAISE EXCEPTION 'Startup score tests failed'; END IF; END $$;

ROLLBACK;
