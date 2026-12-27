-- Tests for 20261227000048_fundraising_amounts.sql. Run by scripts/test-rls.sh
-- after the migration. Rolled back at the end. Alice owns the startup, Carol is
-- an investor, Bob is talent.
BEGIN;
TRUNCATE tests.results;
INSERT INTO startup_fundraising (startup_id, is_raising, round_type, instrument, currency, ask_amount, committed_amount, min_ticket, use_of_funds, active_users, visibility)
VALUES ('51000000-0000-0000-0000-000000000001', true, 'seed', 'safe', 'INR', 20000000, 500000, 100000, 'Hire two people', 1200, 'investors')
ON CONFLICT (startup_id) DO UPDATE SET is_raising = true, round_type = 'seed', instrument = 'safe', ask_amount = 20000000, committed_amount = 500000, min_ticket = 100000, use_of_funds = 'Hire two people', active_users = 1200, visibility = 'investors';
UPDATE profiles SET role = 'investor' WHERE id = 'c1000000-0000-0000-0000-00000000000c';
UPDATE profiles SET role = 'talent' WHERE id = 'b1000000-0000-0000-0000-00000000000b';
DELETE FROM startup_members WHERE startup_id = '51000000-0000-0000-0000-000000000001' AND role <> 'owner';
DELETE FROM data_room_access;
DELETE FROM data_room_requests;
UPDATE startups SET visibility = 'public', status = 'active' WHERE id = '51000000-0000-0000-0000-000000000001';
\set prof 'SELECT 1 FROM fundraising_profiles(ARRAY[''51000000-0000-0000-0000-000000000001'']::uuid[])'

SET ROLE authenticated;
SELECT tests.login('c0000000-0000-0000-0000-00000000000c');
SELECT tests.count_is('new investor: cannot read the table', 'SELECT 1 FROM startup_fundraising', 0);
SELECT tests.count_is('new investor: sees round and traction, no terms',
  :'prof' || ' WHERE is_raising AND round_type = ''seed'' AND active_users = 1200 AND NOT terms_visible AND num_nonnulls(ask_amount, committed_amount, min_ticket, instrument, use_of_funds) = 0', 1);
SELECT tests.allowed('new investor: asks for access', $$INSERT INTO data_room_requests (startup_id, investor_id) VALUES ('51000000-0000-0000-0000-000000000001', auth_profile_id())$$);
SELECT tests.count_is('waiting investor: still no terms', :'prof' || ' WHERE terms_visible OR ask_amount IS NOT NULL', 0);
SELECT tests.blocked('investor: cannot approve themselves', $$SELECT grant_data_room_access('51000000-0000-0000-0000-000000000001', 'c1000000-0000-0000-0000-00000000000c', 30)$$);

SELECT tests.login('b0000000-0000-0000-0000-00000000000b');
SELECT tests.count_is('talent: nothing while it is for investors', :'prof', 0);

SELECT tests.login('a0000000-0000-0000-0000-00000000000a');
SELECT tests.count_is('founder: sees own terms', :'prof' || ' WHERE terms_visible AND ask_amount = 20000000', 1);
SELECT tests.allowed('founder: can still edit', $$UPDATE startup_fundraising SET visibility = 'signed_in' WHERE startup_id = '51000000-0000-0000-0000-000000000001'$$);
SELECT tests.allowed('founder: approves the investor', $$SELECT grant_data_room_access('51000000-0000-0000-0000-000000000001', 'c1000000-0000-0000-0000-00000000000c', 30)$$);

SELECT tests.login('b0000000-0000-0000-0000-00000000000b');
SELECT tests.count_is('talent: open profile, never the terms', :'prof' || ' WHERE NOT terms_visible AND ask_amount IS NULL', 1);

SELECT tests.login('c0000000-0000-0000-0000-00000000000c');
SELECT tests.count_is('approved investor: sees the terms', :'prof' || ' WHERE terms_visible AND ask_amount = 20000000 AND use_of_funds IS NOT NULL', 1);
SELECT tests.count_is('approved investor: table opens too', 'SELECT 1 FROM startup_fundraising', 1);
RESET ROLE;
UPDATE data_room_access SET expires_at = now() - interval '1 minute';
SET ROLE authenticated;
SELECT tests.count_is('expired: terms are gone again', :'prof' || ' WHERE NOT terms_visible AND ask_amount IS NULL', 1);
SELECT tests.count_is('expired: table is closed', 'SELECT 1 FROM startup_fundraising', 0);
RESET ROLE;
UPDATE data_room_access SET expires_at = NULL;
UPDATE startups SET visibility = 'private' WHERE id = '51000000-0000-0000-0000-000000000001';
SET ROLE authenticated;
SELECT tests.count_is('private startup: nothing, even when approved', :'prof', 0);

SELECT tests.login(NULL);
SET ROLE anon;
SELECT tests.blocked('signed out: refused', :'prof');
RESET ROLE;

SELECT CASE WHEN ok THEN ' PASS ' ELSE '*FAIL*' END AS result, name, expected, outcome FROM tests.results ORDER BY seq;
SELECT count(*) FILTER (WHERE ok) AS passed, count(*) FILTER (WHERE NOT ok) AS failed, count(*) AS total FROM tests.results \gset
\echo :passed passed, :failed failed, :total total
DO $$ BEGIN IF EXISTS (SELECT 1 FROM tests.results WHERE NOT ok) THEN RAISE EXCEPTION 'Fundraising amount tests failed'; END IF; END $$;

ROLLBACK;
