-- Investor-ready tests for 20261206100041_investor_ready_fundraising.sql.
-- Uses the RLS test harness (supabase/tests/rls: stub, live extras, helpers, seed).
-- Run after scripts/test-rls.sh has built the test database and 035-037 + 041 are applied:
--   psql -v ON_ERROR_STOP=1 -d alloysphere_rls_test -f supabase/tests/workflows/50_investor_ready_tests.sql
-- Everything runs in a transaction that is rolled back.

BEGIN;
TRUNCATE tests.results;

\set alice_uid 'a0000000-0000-0000-0000-00000000000a'
\set bob_uid   'b0000000-0000-0000-0000-00000000000b'
\set carol_uid 'c0000000-0000-0000-0000-00000000000c'
\set erin_uid  'e0000000-0000-0000-0000-00000000000e'
\set alpha     '51000000-0000-0000-0000-000000000001'
\set echo      '52000000-0000-0000-0000-000000000002'
\set carol     'c1000000-0000-0000-0000-00000000000c'
\set bob       'b1000000-0000-0000-0000-00000000000b'

DELETE FROM notifications;

-- Extra investors for the rate limit test (profiles come from handle_new_user).
INSERT INTO auth.users (id, email, raw_user_meta_data)
SELECT ('f000000' || g || '-0000-0000-0000-000000000000')::uuid, 'inv' || g || '@test.local', '{"name":"Investor"}'::jsonb
FROM generate_series(1, 6) g;
UPDATE profiles SET role = 'investor', onboarding_complete = true
WHERE user_id IN (SELECT ('f000000' || g || '-0000-0000-0000-000000000000')::uuid FROM generate_series(1, 6) g);

-- ------------------------------------------------------------
-- Fundraising profile
-- ------------------------------------------------------------
SELECT tests.login(:'alice_uid');
SET ROLE authenticated;
SELECT tests.allowed('founder: can publish a fundraising profile',
  $q$ INSERT INTO startup_fundraising (startup_id, is_raising, round_type, currency, ask_amount, monthly_revenue, active_users)
      VALUES ('51000000-0000-0000-0000-000000000001', true, 'seed', 'INR', 20000000, 150000, 1200) $q$);
RESET ROLE;

SELECT tests.login(:'erin_uid');
SET ROLE authenticated;
SELECT tests.blocked('other founder: cannot edit someone else''s fundraising profile',
  $q$ UPDATE startup_fundraising SET ask_amount = 1 WHERE startup_id = '51000000-0000-0000-0000-000000000001' $q$);
RESET ROLE;

SELECT tests.login(:'bob_uid');
SET ROLE authenticated;
SELECT tests.count_is('talent: cannot read an investors-only fundraising profile',
  $q$ SELECT 1 FROM startup_fundraising WHERE startup_id = '51000000-0000-0000-0000-000000000001' $q$, 0);
RESET ROLE;

SELECT tests.login(:'carol_uid');
SET ROLE authenticated;
SELECT tests.count_is('investor: can read an investors-only fundraising profile',
  $q$ SELECT 1 FROM startup_fundraising WHERE startup_id = '51000000-0000-0000-0000-000000000001' $q$, 1);
RESET ROLE;

SELECT tests.login(:'alice_uid');
SET ROLE authenticated;
SELECT tests.allowed('founder: can open the profile to every signed-in member',
  $q$ UPDATE startup_fundraising SET visibility = 'signed_in' WHERE startup_id = '51000000-0000-0000-0000-000000000001' $q$);
RESET ROLE;

SELECT tests.login(:'bob_uid');
SET ROLE authenticated;
SELECT tests.count_is('talent: can read a signed-in fundraising profile',
  $q$ SELECT 1 FROM startup_fundraising WHERE startup_id = '51000000-0000-0000-0000-000000000001' $q$, 1);
RESET ROLE;

SELECT tests.login(NULL);
SET ROLE anon;
SELECT tests.blocked('anon: cannot read fundraising profiles',
  $q$ SELECT 1 FROM startup_fundraising $q$);
RESET ROLE;

-- ------------------------------------------------------------
-- Founder -> investor intro requests
-- ------------------------------------------------------------
SELECT tests.login(:'erin_uid');
SET ROLE authenticated;
SELECT tests.allowed('founder: can ask an investor for an intro',
  $q$ INSERT INTO pitch_requests (investor_id, startup_id, founder_id, message, initiated_by)
      VALUES ('c1000000-0000-0000-0000-00000000000c', '52000000-0000-0000-0000-000000000002', 'e1000000-0000-0000-0000-00000000000e', 'Raising a seed round', 'founder') $q$);
SELECT tests.blocked('founder: cannot ask for an intro on behalf of another startup',
  $q$ INSERT INTO pitch_requests (investor_id, startup_id, founder_id, initiated_by)
      VALUES ('c1000000-0000-0000-0000-00000000000c', '51000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-00000000000a', 'founder') $q$);
SELECT tests.blocked('founder: cannot send an intro request to a non-investor',
  $q$ INSERT INTO pitch_requests (investor_id, startup_id, founder_id, initiated_by)
      VALUES ('b1000000-0000-0000-0000-00000000000b', '52000000-0000-0000-0000-000000000002', 'e1000000-0000-0000-0000-00000000000e', 'founder') $q$);
SELECT tests.blocked('founder: cannot accept their own intro request',
  $q$ UPDATE pitch_requests SET status = 'accepted' WHERE startup_id = '52000000-0000-0000-0000-000000000002' AND initiated_by = 'founder' $q$);
RESET ROLE;

SELECT tests.count_is('investor: told about the intro request',
  $q$ SELECT 1 FROM notifications WHERE user_id = 'c1000000-0000-0000-0000-00000000000c' AND type = 'pitch_request_received' AND data->>'initiated_by' = 'founder' $q$, 1);

SELECT tests.login(:'bob_uid');
SET ROLE authenticated;
SELECT tests.blocked('talent: cannot create intro requests',
  $q$ INSERT INTO pitch_requests (investor_id, startup_id, founder_id, initiated_by)
      VALUES ('c1000000-0000-0000-0000-00000000000c', '52000000-0000-0000-0000-000000000002', 'e1000000-0000-0000-0000-00000000000e', 'founder') $q$);
RESET ROLE;

SELECT tests.login(:'carol_uid');
SET ROLE authenticated;
SELECT tests.blocked('investor: cannot flip who started the request',
  $q$ UPDATE pitch_requests SET initiated_by = 'investor' WHERE startup_id = '52000000-0000-0000-0000-000000000002' $q$);
SELECT tests.allowed('investor: can accept a founder''s intro request',
  $q$ UPDATE pitch_requests SET status = 'accepted', response = 'Happy to talk', responded_at = now()
      WHERE startup_id = '52000000-0000-0000-0000-000000000002' AND initiated_by = 'founder' $q$);
SELECT tests.blocked('investor: still cannot answer their own pitch request',
  $q$ UPDATE pitch_requests SET status = 'accepted' WHERE id = '91000000-0000-0000-0000-000000000001' $q$);
RESET ROLE;

SELECT tests.count_is('founder: told the investor accepted',
  $q$ SELECT 1 FROM notifications WHERE user_id = 'e1000000-0000-0000-0000-00000000000e' AND type = 'pitch_request_responded' AND data->>'status' = 'accepted' $q$, 1);

-- Rate limit: 5 unanswered intro requests per startup.
SELECT tests.login(:'erin_uid');
SET ROLE authenticated;
SELECT tests.allowed('founder: up to 5 unanswered intro requests',
  $q$ INSERT INTO pitch_requests (investor_id, startup_id, founder_id, initiated_by)
      SELECT p.id, '52000000-0000-0000-0000-000000000002', 'e1000000-0000-0000-0000-00000000000e', 'founder'
      FROM profiles p WHERE p.user_id IN ('f0000001-0000-0000-0000-000000000000','f0000002-0000-0000-0000-000000000000',
        'f0000003-0000-0000-0000-000000000000','f0000004-0000-0000-0000-000000000000','f0000005-0000-0000-0000-000000000000') $q$);
SELECT tests.blocked('founder: a 6th unanswered intro request is refused',
  $q$ INSERT INTO pitch_requests (investor_id, startup_id, founder_id, initiated_by)
      SELECT p.id, '52000000-0000-0000-0000-000000000002', 'e1000000-0000-0000-0000-00000000000e', 'founder'
      FROM profiles p WHERE p.user_id = 'f0000006-0000-0000-0000-000000000000' $q$);
SELECT tests.allowed('founder: can withdraw an unanswered intro request',
  $q$ DELETE FROM pitch_requests WHERE startup_id = '52000000-0000-0000-0000-000000000002' AND initiated_by = 'founder' AND status = 'pending'
      AND investor_id = (SELECT id FROM profiles WHERE user_id = 'f0000001-0000-0000-0000-000000000000') $q$);
RESET ROLE;

-- ------------------------------------------------------------
-- Data room requests and access
-- ------------------------------------------------------------
SELECT tests.login(:'carol_uid');
SET ROLE authenticated;
SELECT tests.allowed('investor: can ask for data room access',
  $q$ INSERT INTO data_room_requests (startup_id, investor_id, message)
      VALUES ('52000000-0000-0000-0000-000000000002', 'c1000000-0000-0000-0000-00000000000c', 'Would love to see the deck') $q$);
SELECT tests.blocked('investor: cannot approve their own data room request',
  $q$ UPDATE data_room_requests SET status = 'approved' WHERE startup_id = '52000000-0000-0000-0000-000000000002' $q$);
SELECT tests.blocked('investor: cannot grant themselves access',
  $q$ SELECT grant_data_room_access('52000000-0000-0000-0000-000000000002', 'c1000000-0000-0000-0000-00000000000c', NULL) $q$);
SELECT tests.count_is('investor: no access to Echo before approval',
  $q$ SELECT 1 WHERE has_data_room_access('52000000-0000-0000-0000-000000000002') $q$, 0);
RESET ROLE;

SELECT tests.count_is('founder: told about the data room request',
  $q$ SELECT 1 FROM notifications WHERE user_id = 'e1000000-0000-0000-0000-00000000000e' AND type = 'data_room_request' $q$, 1);

SELECT tests.login(:'bob_uid');
SET ROLE authenticated;
SELECT tests.blocked('talent: cannot ask for data room access',
  $q$ INSERT INTO data_room_requests (startup_id, investor_id)
      VALUES ('52000000-0000-0000-0000-000000000002', 'b1000000-0000-0000-0000-00000000000b') $q$);
SELECT tests.count_is('talent: cannot see other people''s data room requests',
  $q$ SELECT 1 FROM data_room_requests $q$, 0);
SELECT tests.blocked('talent: cannot list who has data room access',
  $q$ SELECT * FROM list_data_room_access('52000000-0000-0000-0000-000000000002') $q$);
RESET ROLE;

SELECT tests.login(:'alice_uid');
SET ROLE authenticated;
SELECT tests.blocked('another founder: cannot grant access to Echo',
  $q$ SELECT grant_data_room_access('52000000-0000-0000-0000-000000000002', 'c1000000-0000-0000-0000-00000000000c', 30) $q$);
RESET ROLE;

SELECT tests.login(:'erin_uid');
SET ROLE authenticated;
SELECT tests.count_is('founder: sees the request for their startup',
  $q$ SELECT 1 FROM data_room_requests WHERE startup_id = '52000000-0000-0000-0000-000000000002' AND status = 'pending' $q$, 1);
SELECT tests.blocked('founder: cannot grant data room access to talent',
  $q$ SELECT grant_data_room_access('52000000-0000-0000-0000-000000000002', 'b1000000-0000-0000-0000-00000000000b', 30) $q$);
SELECT tests.allowed('founder: can approve with a 30-day expiry',
  $q$ SELECT grant_data_room_access('52000000-0000-0000-0000-000000000002', 'c1000000-0000-0000-0000-00000000000c', 30) $q$);
SELECT tests.count_is('founder: request is marked approved',
  $q$ SELECT 1 FROM data_room_requests WHERE startup_id = '52000000-0000-0000-0000-000000000002' AND status = 'approved' $q$, 1);
SELECT tests.count_is('founder: can list who has access, with names',
  $q$ SELECT 1 FROM list_data_room_access('52000000-0000-0000-0000-000000000002') WHERE investor_profile_id = 'c1000000-0000-0000-0000-00000000000c' AND status = 'active' $q$, 1);
SELECT tests.allowed('founder: can add an investor-facing document',
  $q$ INSERT INTO startup_documents (id, startup_id, uploaded_by, name, file_url, category, document_type)
      VALUES ('d0c00000-0000-0000-0000-0000000000e1', '52000000-0000-0000-0000-000000000002', 'e0000000-0000-0000-0000-00000000000e', 'Echo deck',
              'e0000000-0000-0000-0000-00000000000e/52000000-0000-0000-0000-000000000002/deck.pdf', 'investor_facing', 'pitch_deck') $q$);
SELECT tests.allowed('founder: can add an internal document',
  $q$ INSERT INTO startup_documents (id, startup_id, uploaded_by, name, file_url, category, document_type)
      VALUES ('d0c00000-0000-0000-0000-0000000000e2', '52000000-0000-0000-0000-000000000002', 'e0000000-0000-0000-0000-00000000000e', 'Echo cap table',
              'e0000000-0000-0000-0000-00000000000e/52000000-0000-0000-0000-000000000002/cap.pdf', 'internal', 'cap_table') $q$);
RESET ROLE;

INSERT INTO storage.objects (bucket_id, name, owner) VALUES
  ('startup_documents', 'e0000000-0000-0000-0000-00000000000e/52000000-0000-0000-0000-000000000002/deck.pdf', 'e0000000-0000-0000-0000-00000000000e'),
  ('startup_documents', 'e0000000-0000-0000-0000-00000000000e/52000000-0000-0000-0000-000000000002/cap.pdf', 'e0000000-0000-0000-0000-00000000000e');

SELECT tests.count_is('investor: told access was granted',
  $q$ SELECT 1 FROM notifications WHERE user_id = 'c1000000-0000-0000-0000-00000000000c' AND type = 'data_room_access_granted' $q$, 1);

SELECT tests.login(:'carol_uid');
SET ROLE authenticated;
SELECT tests.count_is('investor with access: sees investor-facing documents only',
  $q$ SELECT 1 FROM startup_documents WHERE startup_id = '52000000-0000-0000-0000-000000000002' $q$, 1);
SELECT tests.count_is('investor with access: can open the deck file',
  $q$ SELECT 1 FROM storage.objects WHERE bucket_id = 'startup_documents' AND name LIKE '%/52000000-0000-0000-0000-000000000002/deck.pdf' $q$, 1);
SELECT tests.count_is('investor with access: cannot open internal files',
  $q$ SELECT 1 FROM storage.objects WHERE bucket_id = 'startup_documents' AND name LIKE '%/52000000-0000-0000-0000-000000000002/cap.pdf' $q$, 0);
SELECT tests.allowed('investor with access: views are logged',
  $q$ INSERT INTO document_audit_logs (document_id, user_id, action)
      VALUES ('d0c00000-0000-0000-0000-0000000000e1', 'c0000000-0000-0000-0000-00000000000c', 'view') $q$);
SELECT tests.count_is('investor: sees their own access state',
  $q$ SELECT 1 FROM my_data_room_access('52000000-0000-0000-0000-000000000002') WHERE status = 'active' $q$, 1);
RESET ROLE;

SELECT tests.login(:'bob_uid');
SET ROLE authenticated;
SELECT tests.count_is('talent: cannot open data room files',
  $q$ SELECT 1 FROM storage.objects WHERE bucket_id = 'startup_documents' AND name LIKE '%/52000000-0000-0000-0000-000000000002/%' $q$, 0);
SELECT tests.blocked('talent: cannot upload into another startup''s folder',
  $q$ INSERT INTO storage.objects (bucket_id, name, owner)
      VALUES ('startup_documents', 'b0000000-0000-0000-0000-00000000000b/52000000-0000-0000-0000-000000000002/x.pdf', 'b0000000-0000-0000-0000-00000000000b') $q$);
RESET ROLE;

SELECT tests.login(:'erin_uid');
SET ROLE authenticated;
SELECT tests.count_is('founder: sees the view in the activity log',
  $q$ SELECT 1 FROM list_data_room_activity('52000000-0000-0000-0000-000000000002', 50) WHERE viewer_profile_id = 'c1000000-0000-0000-0000-00000000000c' $q$, 1);
SELECT tests.allowed('founder: can share the deck with every signed-in member',
  $q$ UPDATE startup_documents SET is_public = true WHERE id = 'd0c00000-0000-0000-0000-0000000000e1' $q$);
SELECT tests.allowed('founder: can revoke access',
  $q$ SELECT revoke_data_room_access((SELECT access_id FROM list_data_room_access('52000000-0000-0000-0000-000000000002') LIMIT 1)) $q$);
RESET ROLE;

SELECT tests.login(:'bob_uid');
SET ROLE authenticated;
SELECT tests.count_is('talent: can open a deck shared with every signed-in member',
  $q$ SELECT 1 FROM storage.objects WHERE bucket_id = 'startup_documents' AND name LIKE '%/52000000-0000-0000-0000-000000000002/deck.pdf' $q$, 1);
RESET ROLE;

SELECT tests.login(:'carol_uid');
SET ROLE authenticated;
SELECT tests.count_is('investor after revoke: internal files still hidden, access gone',
  $q$ SELECT 1 WHERE has_data_room_access('52000000-0000-0000-0000-000000000002') $q$, 0);
SELECT tests.allowed('investor after revoke: can ask again',
  $q$ INSERT INTO data_room_requests (startup_id, investor_id) VALUES ('52000000-0000-0000-0000-000000000002', 'c1000000-0000-0000-0000-00000000000c') $q$);
RESET ROLE;

-- ------------------------------------------------------------
-- Shortlist
-- ------------------------------------------------------------
SELECT tests.login(:'carol_uid');
SET ROLE authenticated;
SELECT tests.allowed('investor: can shortlist a startup',
  $q$ INSERT INTO saved_startups (user_id, startup_id) VALUES ('c1000000-0000-0000-0000-00000000000c', '52000000-0000-0000-0000-000000000002') $q$);
SELECT tests.allowed('investor: can move a shortlisted startup to diligence with a note',
  $q$ UPDATE saved_startups SET pipeline_stage = 'diligence', notes = 'Strong team'
      WHERE user_id = 'c1000000-0000-0000-0000-00000000000c' AND startup_id = '52000000-0000-0000-0000-000000000002' $q$);
SELECT tests.blocked('investor: pipeline stage must be a known value',
  $q$ UPDATE saved_startups SET pipeline_stage = 'unicorn' WHERE user_id = 'c1000000-0000-0000-0000-00000000000c' $q$);
RESET ROLE;

SELECT tests.login(:'bob_uid');
SET ROLE authenticated;
SELECT tests.blocked('others: cannot edit an investor''s shortlist',
  $q$ UPDATE saved_startups SET notes = 'x' WHERE user_id = 'c1000000-0000-0000-0000-00000000000c' $q$);
RESET ROLE;

SELECT CASE WHEN ok THEN ' PASS ' ELSE '*FAIL*' END AS result, name, expected, outcome FROM tests.results ORDER BY seq;
SELECT count(*) FILTER (WHERE ok) AS passed, count(*) FILTER (WHERE NOT ok) AS failed, count(*) AS total FROM tests.results \gset
\echo :passed passed, :failed failed, :total total
DO $$ BEGIN IF EXISTS (SELECT 1 FROM tests.results WHERE NOT ok) THEN RAISE EXCEPTION 'investor-ready tests failed'; END IF; END $$;

ROLLBACK;
