-- Tests for 20270101000049_who_can_apply.sql. Run by scripts/test-rls.sh after
-- the migration. Rolled back at the end. Alice owns the startup; Bob and Carol
-- are talent; Dave is another founder.
BEGIN;
TRUNCATE tests.results;
UPDATE profiles SET role = 'founder' WHERE id IN ('a1000000-0000-0000-0000-00000000000a', 'd1000000-0000-0000-0000-00000000000d');
UPDATE profiles SET role = 'talent' WHERE id IN ('b1000000-0000-0000-0000-00000000000b', 'c1000000-0000-0000-0000-00000000000c');
DELETE FROM applications;
DELETE FROM notifications;
INSERT INTO opportunities (id, startup_id, title, commitment, location, status, pay_unpaid) VALUES
  ('02000000-0000-0000-0000-0000000000f1', '51000000-0000-0000-0000-000000000001', 'Firmware Engineer', 'part_time', 'Remote', 'open', true),
  ('02000000-0000-0000-0000-0000000000f2', '51000000-0000-0000-0000-000000000001', 'Designer', 'part_time', 'Remote', 'open', true);

CREATE FUNCTION tests.apply_as(p uuid, o uuid) RETURNS text LANGUAGE sql AS $$
  SELECT format('INSERT INTO applications (opportunity_id, applicant_id, startup_id) VALUES (%L, %L, %L)', o, p, '51000000-0000-0000-0000-000000000001') $$;
GRANT EXECUTE ON FUNCTION tests.apply_as(uuid, uuid) TO authenticated;

SET ROLE authenticated;
SELECT tests.login('d0000000-0000-0000-0000-00000000000d');
SELECT tests.blocked('a founder cannot apply', tests.apply_as('d1000000-0000-0000-0000-00000000000d', '02000000-0000-0000-0000-0000000000f1'));
SELECT tests.blocked('a founder cannot delete another startup''s role', $$DELETE FROM opportunities WHERE id = '02000000-0000-0000-0000-0000000000f1'$$);
SELECT tests.login('b0000000-0000-0000-0000-00000000000b');
SELECT tests.allowed('talent can apply', tests.apply_as('b1000000-0000-0000-0000-00000000000b', '02000000-0000-0000-0000-0000000000f1'));
SELECT tests.allowed('talent can withdraw', $$UPDATE applications SET status = 'withdrawn' WHERE applicant_id = auth_profile_id()$$);
SELECT tests.allowed('talent can remove the withdrawn one', $$DELETE FROM applications WHERE applicant_id = auth_profile_id() AND status = 'withdrawn'$$);
SELECT tests.allowed('talent can apply again', tests.apply_as('b1000000-0000-0000-0000-00000000000b', '02000000-0000-0000-0000-0000000000f1'));
SELECT tests.login('c0000000-0000-0000-0000-00000000000c');
SELECT tests.allowed('another talent applies', tests.apply_as('c1000000-0000-0000-0000-00000000000c', '02000000-0000-0000-0000-0000000000f1'));
SELECT tests.allowed('and to the second role', tests.apply_as('c1000000-0000-0000-0000-00000000000c', '02000000-0000-0000-0000-0000000000f2'));
SELECT tests.blocked('an applicant cannot delete the role', $$DELETE FROM opportunities WHERE id = '02000000-0000-0000-0000-0000000000f1'$$);
RESET ROLE;
UPDATE applications SET status = 'rejected' WHERE applicant_id = 'c1000000-0000-0000-0000-00000000000c' AND opportunity_id = '02000000-0000-0000-0000-0000000000f1';
DELETE FROM notifications;

SET ROLE authenticated;
SELECT tests.login('a0000000-0000-0000-0000-00000000000a');
SELECT tests.allowed('the owner deletes their role', $$DELETE FROM opportunities WHERE id = '02000000-0000-0000-0000-0000000000f1'$$);
RESET ROLE;
SELECT tests.count_is('the waiting applicant is told',
  $q$SELECT 1 FROM notifications WHERE user_id = 'b1000000-0000-0000-0000-00000000000b' AND title = 'The Firmware Engineer role was removed' AND data->>'link' = '/jobs'$q$, 1);
SELECT tests.count_is('someone already declined is not told again', 'SELECT 1 FROM notifications', 1);

SELECT tests.login(NULL);
SELECT tests.allowed('an applicant can delete their account', $$DELETE FROM auth.users WHERE id = 'b0000000-0000-0000-0000-00000000000b'$$);
SELECT tests.allowed('a founder with applicants can delete their account', $$DELETE FROM auth.users WHERE id = 'a0000000-0000-0000-0000-00000000000a'$$);
SELECT tests.count_is('their applicants are told',
  $q$SELECT 1 FROM notifications WHERE user_id = 'c1000000-0000-0000-0000-00000000000c' AND title = 'The Designer role was removed'$q$, 1);

SELECT CASE WHEN ok THEN ' PASS ' ELSE '*FAIL*' END AS result, name, expected, outcome FROM tests.results ORDER BY seq;
SELECT count(*) FILTER (WHERE ok) AS passed, count(*) FILTER (WHERE NOT ok) AS failed, count(*) AS total FROM tests.results \gset
\echo :passed passed, :failed failed, :total total
DO $$ BEGIN IF EXISTS (SELECT 1 FROM tests.results WHERE NOT ok) THEN RAISE EXCEPTION 'Who can apply tests failed'; END IF; END $$;

ROLLBACK;
