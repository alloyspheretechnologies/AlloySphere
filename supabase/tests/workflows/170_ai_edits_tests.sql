-- Tests for 20270101000054_ai_edits.sql. Run by scripts/test-rls.sh after the
-- migration. Rolled back at the end.
BEGIN;
TRUNCATE tests.results;

\set alice_uid 'a0000000-0000-0000-0000-00000000000a'
\set bob_uid   'b0000000-0000-0000-0000-00000000000b'
\set carol_uid 'c0000000-0000-0000-0000-00000000000c'

DELETE FROM applications;
DELETE FROM startup_updates;
DELETE FROM posts;
UPDATE opportunities SET status = 'open', pay_unpaid = false, commitment = 'full_time', salary_min = 100, salary_max = 200, salary_period = 'month', salary_currency = 'INR', description = 'Old role';
UPDATE startups SET description = 'Old text', stage = 'idea' WHERE id = '51000000-0000-0000-0000-000000000001';
UPDATE profiles SET headline = 'Old headline', bio = 'Old bio', skills = '{Go}' WHERE id IN ('a1000000-0000-0000-0000-00000000000a', 'b1000000-0000-0000-0000-00000000000b');
DELETE FROM investor_profiles WHERE user_id = 'c1000000-0000-0000-0000-00000000000c';
INSERT INTO startup_updates (id, startup_id, author_id, title, content) VALUES
  ('e1000000-0000-0000-0000-000000000001', '51000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-00000000000a', 'We hire', 'Four roles'),
  ('e1000000-0000-0000-0000-000000000002', '51000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-00000000000a', 'Gone soon', 'Bye'),
  ('e1000000-0000-0000-0000-000000000003', '52000000-0000-0000-0000-000000000002', 'd1000000-0000-0000-0000-00000000000d', 'Echo news', 'Theirs');
INSERT INTO posts (author_id, startup_id, type, content) VALUES
  ('a1000000-0000-0000-0000-00000000000a', '51000000-0000-0000-0000-000000000001', 'general_update', E'We hire\n\nFour roles'),
  ('a1000000-0000-0000-0000-00000000000a', '51000000-0000-0000-0000-000000000001', 'general_update', E'Gone soon\n\nBye'),
  ('a1000000-0000-0000-0000-00000000000a', '51000000-0000-0000-0000-000000000001', 'general_update', 'Another post');

CREATE FUNCTION pg_temp.draft(n int, who uuid, startup uuid, k text, body jsonb) RETURNS void LANGUAGE sql AS $$
  INSERT INTO ai_actions (id, profile_id, startup_id, kind, payload, summary, source)
  VALUES (('ae000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid, who, startup, k, body, 's', 'connector') $$;
SELECT pg_temp.draft(1, 'a1000000-0000-0000-0000-00000000000a', NULL, 'profile_edit', '{"changes":{"headline":"New headline","skills":["Go","SQL"]},"before":{"headline":"Old headline","skills":["Go"]}}');
SELECT pg_temp.draft(2, 'a1000000-0000-0000-0000-00000000000a', NULL, 'profile_edit', '{"changes":{"bio":"New bio"},"before":{"bio":"Something else"}}');
SELECT pg_temp.draft(3, 'a1000000-0000-0000-0000-00000000000a', '51000000-0000-0000-0000-000000000001', 'startup_edit', '{"changes":{"description":"New text","stage":"mvp"},"before":{"description":"Old text","stage":"idea"}}');
SELECT pg_temp.draft(4, 'a1000000-0000-0000-0000-00000000000a', '52000000-0000-0000-0000-000000000002', 'startup_edit', '{"changes":{"description":"Hacked"},"before":{"description":null}}');
SELECT pg_temp.draft(5, 'a1000000-0000-0000-0000-00000000000a', '51000000-0000-0000-0000-000000000001', 'update_edit', '{"update_id":"e1000000-0000-0000-0000-000000000001","changes":{"content":"Two roles"},"before":{"content":"Four roles"}}');
SELECT pg_temp.draft(6, 'a1000000-0000-0000-0000-00000000000a', '51000000-0000-0000-0000-000000000001', 'update_delete', '{"update_id":"e1000000-0000-0000-0000-000000000002","before":{"title":"Gone soon","content":"Bye"},"also_remove_post":true}');
SELECT pg_temp.draft(7, 'a1000000-0000-0000-0000-00000000000a', '51000000-0000-0000-0000-000000000001', 'update_delete', '{"update_id":"e1000000-0000-0000-0000-000000000003","before":{"title":"Echo news","content":"Theirs"}}');
SELECT pg_temp.draft(8, 'a1000000-0000-0000-0000-00000000000a', '51000000-0000-0000-0000-000000000001', 'role_edit', '{"role_id":"01000000-0000-0000-0000-000000000001","changes":{"status":"closed","salary_max":300},"before":{"status":"open","salary_max":200}}');
SELECT pg_temp.draft(9, 'a1000000-0000-0000-0000-00000000000a', '51000000-0000-0000-0000-000000000001', 'role_edit', '{"role_id":"01000000-0000-0000-0000-000000000001","changes":{"salary_min":null,"salary_max":null},"before":{"salary_min":100,"salary_max":300}}');
SELECT pg_temp.draft(10, 'a1000000-0000-0000-0000-00000000000a', '51000000-0000-0000-0000-000000000001', 'role_delete', '{"role_id":"01000000-0000-0000-0000-000000000001","before":{"title":"Engineer"},"applications":0}');
SELECT pg_temp.draft(11, 'a1000000-0000-0000-0000-00000000000a', '51000000-0000-0000-0000-000000000001', 'role_delete', '{"role_id":"01000000-0000-0000-0000-000000000001","before":{"title":"Engineer"},"applications":1}');
SELECT pg_temp.draft(12, 'b1000000-0000-0000-0000-00000000000b', NULL, 'profile_edit', '{"changes":{"firm_name":"Fake Fund"},"before":{"firm_name":null}}');
SELECT pg_temp.draft(13, 'c1000000-0000-0000-0000-00000000000c', NULL, 'profile_edit', '{"changes":{"firm_name":"Carol Capital","preferred_stages":["mvp","seed"],"check_size_min":10000},"before":{"firm_name":null,"preferred_stages":null,"check_size_min":null}}');
SELECT pg_temp.draft(14, 'a1000000-0000-0000-0000-00000000000a', NULL, 'profile_edit', '{"changes":{"role":"admin","is_public":true,"username":"x"},"before":{"role":"founder","is_public":false,"username":null}}');
SELECT pg_temp.draft(15, 'a1000000-0000-0000-0000-00000000000a', '51000000-0000-0000-0000-000000000001', 'startup_edit', '{"changes":{"stage":"growth"},"before":{}}');
SELECT pg_temp.draft(16, 'b1000000-0000-0000-0000-00000000000b', '51000000-0000-0000-0000-000000000001', 'startup_edit', '{"changes":{"stage":"growth"},"before":{"stage":"mvp"}}');

SELECT tests.login(:'alice_uid');
SET ROLE authenticated;
SELECT tests.allowed('profile: approves changes', $q$ SELECT approve_ai_action('ae000000-0000-0000-0000-000000000001') $q$);
SELECT tests.count_is('profile: only the shown fields changed', $q$ SELECT 1 FROM profiles WHERE id = 'a1000000-0000-0000-0000-00000000000a' AND headline = 'New headline' AND skills = '{Go,SQL}' AND bio = 'Old bio' $q$, 1);
SELECT tests.blocked('profile: refused when the old text is not what is there', $q$ SELECT approve_ai_action('ae000000-0000-0000-0000-000000000002') $q$);
SELECT tests.allowed('startup: approves changes', $q$ SELECT approve_ai_action('ae000000-0000-0000-0000-000000000003') $q$);
SELECT tests.count_is('startup: changed', $q$ SELECT 1 FROM startups WHERE id = '51000000-0000-0000-0000-000000000001' AND description = 'New text' AND stage = 'mvp' $q$, 1);
SELECT tests.blocked('startup: not someone else''s', $q$ SELECT approve_ai_action('ae000000-0000-0000-0000-000000000004') $q$);
SELECT tests.blocked('startup: refused when a change was not shown', $q$ SELECT approve_ai_action('ae000000-0000-0000-0000-000000000015') $q$);
SELECT tests.allowed('update: approves changes', $q$ SELECT approve_ai_action('ae000000-0000-0000-0000-000000000005') $q$);
SELECT tests.count_is('update: changed on the page', $q$ SELECT 1 FROM startup_updates WHERE title = 'We hire' AND content = 'Two roles' $q$, 1);
SELECT tests.count_is('update: and in the community', $q$ SELECT 1 FROM posts WHERE content = E'We hire\n\nTwo roles' $q$, 1);
SELECT tests.allowed('update: approves deleting', $q$ SELECT approve_ai_action('ae000000-0000-0000-0000-000000000006') $q$);
SELECT tests.count_is('update: gone, with its post; others stay', $q$ SELECT 1 FROM startup_updates WHERE title = 'Gone soon' UNION ALL SELECT 1 FROM posts WHERE content LIKE 'Gone soon%' $q$, 0);
SELECT tests.count_is('update: other posts stay', $q$ SELECT 1 FROM posts WHERE author_id = 'a1000000-0000-0000-0000-00000000000a' $q$, 2);
SELECT tests.blocked('update: not another startup''s', $q$ SELECT approve_ai_action('ae000000-0000-0000-0000-000000000007') $q$);
SELECT tests.allowed('role: approves closing and new pay', $q$ SELECT approve_ai_action('ae000000-0000-0000-0000-000000000008') $q$);
SELECT tests.count_is('role: closed with the new pay', $q$ SELECT 1 FROM opportunities WHERE id = '01000000-0000-0000-0000-000000000001' AND status = 'closed' AND salary_min = 100 AND salary_max = 300 $q$, 1);
SELECT tests.blocked('role: cannot hide the pay', $q$ SELECT approve_ai_action('ae000000-0000-0000-0000-000000000009') $q$);
SELECT tests.try($q$ SELECT approve_ai_action('ae000000-0000-0000-0000-000000000014') $q$);
SELECT tests.count_is('profile: role, visibility and username are out of reach', $q$ SELECT 1 FROM profiles WHERE id = 'a1000000-0000-0000-0000-00000000000a' AND role = 'founder' AND username IS DISTINCT FROM 'x' AND NOT is_public $q$, 1);
SELECT tests.blocked('update: cannot be moved to another startup', $q$ UPDATE startup_updates SET startup_id = '52000000-0000-0000-0000-000000000002' $q$);
SELECT tests.blocked('update: cannot edit another startup''s', $q$ UPDATE startup_updates SET title = 'Mine' WHERE id = 'e1000000-0000-0000-0000-000000000003' $q$);
RESET ROLE;

INSERT INTO applications (opportunity_id, applicant_id, startup_id, status) VALUES
  ('01000000-0000-0000-0000-000000000001', 'b1000000-0000-0000-0000-00000000000b', '51000000-0000-0000-0000-000000000001', 'applied');
SELECT tests.login(:'alice_uid');
SET ROLE authenticated;
SELECT tests.blocked('role: not deleted when someone applied since', $q$ SELECT approve_ai_action('ae000000-0000-0000-0000-000000000010') $q$);
SELECT tests.allowed('role: deleted when the number still holds', $q$ SELECT approve_ai_action('ae000000-0000-0000-0000-000000000011') $q$);
SELECT tests.count_is('role: gone', $q$ SELECT 1 FROM opportunities WHERE id = '01000000-0000-0000-0000-000000000001' $q$, 0);
RESET ROLE;

SELECT tests.login(:'bob_uid');
SET ROLE authenticated;
SELECT tests.blocked('talent: no investor details', $q$ SELECT approve_ai_action('ae000000-0000-0000-0000-000000000012') $q$);
SELECT tests.blocked('talent: cannot change a startup', $q$ SELECT approve_ai_action('ae000000-0000-0000-0000-000000000016') $q$);
RESET ROLE;
SELECT tests.login(:'carol_uid');
SET ROLE authenticated;
SELECT tests.allowed('investor: approves, with no preferences saved before', $q$ SELECT approve_ai_action('ae000000-0000-0000-0000-000000000013') $q$);
SELECT tests.count_is('investor: saved', $q$ SELECT 1 FROM investor_profiles WHERE user_id = 'c1000000-0000-0000-0000-00000000000c' AND firm_name = 'Carol Capital' AND preferred_stages::text = '{mvp,seed}' AND check_size_min = 10000 $q$, 1);
RESET ROLE;

SELECT CASE WHEN ok THEN ' PASS ' ELSE '*FAIL*' END AS result, name, expected, outcome FROM tests.results ORDER BY seq;
SELECT count(*) FILTER (WHERE ok) AS passed, count(*) FILTER (WHERE NOT ok) AS failed, count(*) AS total FROM tests.results \gset
\echo :passed passed, :failed failed, :total total
DO $$ BEGIN IF EXISTS (SELECT 1 FROM tests.results WHERE NOT ok) THEN RAISE EXCEPTION 'AI edits tests failed'; END IF; END $$;

ROLLBACK;
