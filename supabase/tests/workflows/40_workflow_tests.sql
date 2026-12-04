-- Founder / investor / talent workflow tests for 20261204000037_workflow_sync.sql.
-- Uses the RLS test harness (supabase/tests/rls: stub, live extras, helpers, seed).
-- Run after scripts/test-rls.sh has built the test database:
--   psql -v ON_ERROR_STOP=1 -d alloysphere_rls_test -f supabase/migrations/20261204000037_workflow_sync.sql
--   psql -v ON_ERROR_STOP=1 -d alloysphere_rls_test -f supabase/tests/workflows/40_workflow_tests.sql
-- Everything runs in a transaction that is rolled back.

BEGIN;
TRUNCATE tests.results;

\set alice_uid 'a0000000-0000-0000-0000-00000000000a'
\set bob_uid   'b0000000-0000-0000-0000-00000000000b'
\set carol_uid 'c0000000-0000-0000-0000-00000000000c'
\set erin_uid  'e0000000-0000-0000-0000-00000000000e'

-- Seed data notifications should not count.
DELETE FROM notifications;

-- ------------------------------------------------------------
-- Talent applies -> founder gets exactly one notification
-- ------------------------------------------------------------
SELECT tests.login(:'bob_uid');
SET ROLE authenticated;
SELECT tests.allowed('talent: can apply to an open role',
  $q$ INSERT INTO applications (opportunity_id, applicant_id, startup_id)
      VALUES ('02000000-0000-0000-0000-000000000002', 'b1000000-0000-0000-0000-00000000000b', '52000000-0000-0000-0000-000000000002') $q$);
RESET ROLE;
SELECT tests.count_is('founder: one notification per new application',
  $q$ SELECT 1 FROM notifications WHERE user_id = 'e1000000-0000-0000-0000-00000000000e' AND type = 'application_received' $q$, 1);
SELECT tests.count_is('founder: application notification links to the hiring pipeline',
  $q$ SELECT 1 FROM notifications WHERE user_id = 'e1000000-0000-0000-0000-00000000000e' AND data->>'link' = '/workspace/recruitment' $q$, 1);

-- ------------------------------------------------------------
-- Founder moves application through review
-- ------------------------------------------------------------
SELECT tests.login(:'alice_uid');
SET ROLE authenticated;
SELECT tests.allowed('founder: can move application to interview',
  $q$ UPDATE applications SET status = 'interview', reviewed_at = now() WHERE id = 'a9000000-0000-0000-0000-000000000001' $q$);
RESET ROLE;
SELECT tests.count_is('talent: told about the interview, with a link',
  $q$ SELECT 1 FROM notifications WHERE user_id = 'b1000000-0000-0000-0000-00000000000b' AND type = 'application_updated' AND data->>'link' = '/applications' $q$, 1);

SELECT tests.login(:'alice_uid');
SET ROLE authenticated;
SELECT tests.allowed('founder: can accept the application',
  $q$ UPDATE applications SET status = 'accepted', reviewed_at = now() WHERE id = 'a9000000-0000-0000-0000-000000000001' $q$);
RESET ROLE;
SELECT tests.count_is('accepted talent joins the startup team',
  $q$ SELECT 1 FROM startup_members WHERE startup_id = '51000000-0000-0000-0000-000000000001' AND user_id = 'b1000000-0000-0000-0000-00000000000b' AND status = 'active' $q$, 1);
SELECT tests.count_is('talent: one acceptance notification',
  $q$ SELECT 1 FROM notifications WHERE user_id = 'b1000000-0000-0000-0000-00000000000b' AND type = 'application_accepted' $q$, 1);

SELECT tests.login(:'bob_uid');
SET ROLE authenticated;
SELECT tests.count_is('new team member can see the team roster',
  $q$ SELECT 1 FROM startup_members WHERE startup_id = '51000000-0000-0000-0000-000000000001' $q$, 2);
SELECT tests.blocked('talent: still cannot accept their own application',
  $q$ UPDATE applications SET status = 'accepted' WHERE id IN (SELECT id FROM applications WHERE startup_id = '52000000-0000-0000-0000-000000000002') $q$);
SELECT tests.allowed('talent: can withdraw a pending application',
  $q$ UPDATE applications SET status = 'withdrawn' WHERE startup_id = '52000000-0000-0000-0000-000000000002' $q$);
RESET ROLE;
SELECT tests.count_is('founder: told when an applicant withdraws',
  $q$ SELECT 1 FROM notifications WHERE user_id = 'e1000000-0000-0000-0000-00000000000e' AND type = 'application_updated' $q$, 1);

-- ------------------------------------------------------------
-- Pitch request answered -> investor notified
-- ------------------------------------------------------------
SELECT tests.login(:'alice_uid');
SET ROLE authenticated;
SELECT tests.allowed('founder: can accept a pitch request',
  $q$ UPDATE pitch_requests SET status = 'accepted', response = 'Deck: https://example.test/deck', responded_at = now() WHERE id = '91000000-0000-0000-0000-000000000001' $q$);
RESET ROLE;
SELECT tests.count_is('investor: notified that the pitch was accepted',
  $q$ SELECT 1 FROM notifications WHERE user_id = 'c1000000-0000-0000-0000-00000000000c' AND type = 'pitch_request_responded' AND data->>'link' = '/pitch-requests' $q$, 1);

-- ------------------------------------------------------------
-- Direct messages
-- ------------------------------------------------------------
SELECT tests.login(:'carol_uid');
SET ROLE authenticated;
SELECT tests.count_is('investor: find_or_create_dm reuses the existing conversation',
  $q$ SELECT 1 WHERE find_or_create_dm('c1000000-0000-0000-0000-00000000000c', 'a1000000-0000-0000-0000-00000000000a') = 'c0a00000-0000-0000-0000-000000000001' $q$, 1);
SELECT tests.allowed('investor: find_or_create_dm starts a new conversation',
  $q$ SELECT find_or_create_dm('c1000000-0000-0000-0000-00000000000c', 'b1000000-0000-0000-0000-00000000000b') $q$);
SELECT tests.blocked('find_or_create_dm: cannot act as someone else',
  $q$ SELECT find_or_create_dm('a1000000-0000-0000-0000-00000000000a', 'b1000000-0000-0000-0000-00000000000b') $q$);
SELECT tests.allowed('investor: can message in the new conversation',
  $q$ INSERT INTO messages (conversation_id, sender_id, content)
      SELECT find_or_create_dm('c1000000-0000-0000-0000-00000000000c', 'b1000000-0000-0000-0000-00000000000b'), 'c1000000-0000-0000-0000-00000000000c', 'Hi Bob' $q$);
RESET ROLE;
SELECT tests.count_is('recipient: one notification per message',
  $q$ SELECT 1 FROM notifications WHERE user_id = 'b1000000-0000-0000-0000-00000000000b' AND type = 'message' $q$, 1);

SELECT tests.login(NULL);
SET ROLE anon;
SELECT tests.blocked('anon: cannot call find_or_create_dm',
  $q$ SELECT find_or_create_dm('c1000000-0000-0000-0000-00000000000c', 'b1000000-0000-0000-0000-00000000000b') $q$);
RESET ROLE;

-- ------------------------------------------------------------
-- Follows notify once
-- ------------------------------------------------------------
SELECT tests.login(:'carol_uid');
SET ROLE authenticated;
SELECT tests.allowed('investor: can follow a startup',
  $q$ INSERT INTO startup_followers (startup_id, user_id) VALUES ('52000000-0000-0000-0000-000000000002', 'c1000000-0000-0000-0000-00000000000c') $q$);
RESET ROLE;
SELECT tests.count_is('founder: one notification per follow',
  $q$ SELECT 1 FROM notifications WHERE user_id = 'e1000000-0000-0000-0000-00000000000e' AND type = 'startup_followed' $q$, 1);

SELECT CASE WHEN ok THEN 'PASS' ELSE 'FAIL' END AS result, name, expected, outcome
FROM tests.results ORDER BY seq;

SELECT count(*) FILTER (WHERE ok) AS passed, count(*) FILTER (WHERE NOT ok) AS failed, count(*) AS total
FROM tests.results \gset
\echo :passed passed, :failed failed, :total total

DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM tests.results WHERE NOT ok) THEN
    RAISE EXCEPTION 'Workflow tests failed';
  END IF;
END $$;
ROLLBACK;
