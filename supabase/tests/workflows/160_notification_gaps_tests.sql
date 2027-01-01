-- Tests for 20270101000053_notification_gaps.sql. Run by scripts/test-rls.sh
-- after the migration. Rolled back at the end.
BEGIN;
TRUNCATE tests.results;
DELETE FROM notifications;
DELETE FROM saved_startups;
UPDATE profiles SET role = 'talent' WHERE id IN ('b1000000-0000-0000-0000-00000000000b', 'd1000000-0000-0000-0000-00000000000d');
UPDATE profiles SET role = 'investor' WHERE id = 'c1000000-0000-0000-0000-00000000000c';

-- Like, follow and save: undo and repeat.
SET ROLE authenticated;
SELECT tests.login('c0000000-0000-0000-0000-00000000000c');
DELETE FROM startup_likes WHERE user_id = 'c1000000-0000-0000-0000-00000000000c';
DELETE FROM startup_followers WHERE user_id = 'c1000000-0000-0000-0000-00000000000c';
DO $$
BEGIN
  FOR i IN 1..3 LOOP
    INSERT INTO startup_likes (startup_id, user_id) VALUES ('51000000-0000-0000-0000-000000000001', 'c1000000-0000-0000-0000-00000000000c');
    INSERT INTO startup_followers (startup_id, user_id) VALUES ('51000000-0000-0000-0000-000000000001', 'c1000000-0000-0000-0000-00000000000c');
    INSERT INTO saved_startups (startup_id, user_id) VALUES ('51000000-0000-0000-0000-000000000001', 'c1000000-0000-0000-0000-00000000000c');
    IF i < 3 THEN
      DELETE FROM startup_likes WHERE user_id = 'c1000000-0000-0000-0000-00000000000c';
      DELETE FROM startup_followers WHERE user_id = 'c1000000-0000-0000-0000-00000000000c';
      DELETE FROM saved_startups WHERE user_id = 'c1000000-0000-0000-0000-00000000000c';
    END IF;
  END LOOP;
END $$;
SELECT tests.login('d0000000-0000-0000-0000-00000000000d');
DELETE FROM startup_followers WHERE user_id = 'd1000000-0000-0000-0000-00000000000d';
INSERT INTO startup_followers (startup_id, user_id) VALUES ('51000000-0000-0000-0000-000000000001', 'd1000000-0000-0000-0000-00000000000d');
RESET ROLE;
SELECT tests.count_is('three likes in a row tell the founder once', $q$SELECT 1 FROM notifications WHERE type = 'startup_liked'$q$, 1);
SELECT tests.count_is('three follows once, and another person still counts', $q$SELECT 1 FROM notifications WHERE type = 'startup_followed'$q$, 2);
SELECT tests.count_is('three saves once', $q$SELECT 1 FROM notifications WHERE type = 'investor_interest'$q$, 1);

-- Comments.
INSERT INTO posts (id, author_id, content) VALUES ('0e000000-0000-0000-0000-0000000000e1', 'a1000000-0000-0000-0000-00000000000a', 'We shipped the beta');
SET ROLE authenticated;
SELECT tests.login('b0000000-0000-0000-0000-00000000000b');
SELECT tests.allowed('a member comments', $$INSERT INTO post_comments (post_id, author_id, content) VALUES ('0e000000-0000-0000-0000-0000000000e1', 'b1000000-0000-0000-0000-00000000000b', 'Secret words')$$);
SELECT tests.login('a0000000-0000-0000-0000-00000000000a');
SELECT tests.allowed('the author answers', $$INSERT INTO post_comments (post_id, author_id, content) VALUES ('0e000000-0000-0000-0000-0000000000e1', 'a1000000-0000-0000-0000-00000000000a', 'Thanks')$$);
RESET ROLE;
SELECT tests.count_is('only the other person''s comment is announced, to the author', $q$SELECT 1 FROM notifications WHERE type = 'comment' AND user_id = 'a1000000-0000-0000-0000-00000000000a'$q$, 1);
SELECT tests.count_is('nobody else is told', $q$SELECT 1 FROM notifications WHERE type = 'comment'$q$, 1);
SELECT tests.count_is('the comment is not copied', $q$SELECT 1 FROM notifications WHERE body LIKE '%Secret%' OR title LIKE '%Secret%'$q$, 0);

-- A declined data room request.
INSERT INTO data_room_requests (id, startup_id, investor_id, status) VALUES ('0f000000-0000-0000-0000-0000000000f1', '52000000-0000-0000-0000-000000000002', 'c1000000-0000-0000-0000-00000000000c', 'pending');
SET ROLE authenticated;
SELECT tests.login('a0000000-0000-0000-0000-00000000000a');
SELECT tests.blocked('another founder cannot decline it', $$SELECT decline_data_room_request('0f000000-0000-0000-0000-0000000000f1')$$);
SELECT tests.login('e0000000-0000-0000-0000-00000000000e');
SELECT tests.allowed('the owner declines it', $$SELECT decline_data_room_request('0f000000-0000-0000-0000-0000000000f1')$$);
SELECT tests.allowed('declining twice is harmless', $$SELECT decline_data_room_request('0f000000-0000-0000-0000-0000000000f1')$$);
RESET ROLE;
SELECT tests.count_is('the investor is told once', $q$SELECT 1 FROM notifications WHERE type = 'pitch_request_responded' AND user_id = 'c1000000-0000-0000-0000-00000000000c'$q$, 1);

-- Reply time: the first answer counts, later steps do not move it.
DELETE FROM applications;
INSERT INTO applications (id, opportunity_id, applicant_id, startup_id, status, applied_at) VALUES
  ('a9000000-0000-0000-0000-0000000000a1', '01000000-0000-0000-0000-000000000001', 'b1000000-0000-0000-0000-00000000000b', '51000000-0000-0000-0000-000000000001', 'applied', now() - interval '2 days');
SELECT tests.count_is('no answer yet, no reply time', $q$SELECT * FROM startup_reply_stats(ARRAY['51000000-0000-0000-0000-000000000001']::uuid[])$q$, 0);
SET ROLE authenticated;
SELECT tests.login('a0000000-0000-0000-0000-00000000000a');
UPDATE applications SET status = 'reviewing', reviewed_at = now(), first_reply_at = now() - interval '2 days' WHERE id = 'a9000000-0000-0000-0000-0000000000a1';
UPDATE applications SET status = 'accepted', reviewed_at = now() + interval '20 days' WHERE id = 'a9000000-0000-0000-0000-0000000000a1';
UPDATE applications SET first_reply_at = applied_at WHERE id = 'a9000000-0000-0000-0000-0000000000a1';
RESET ROLE;
SELECT tests.count_is('two days, not twenty-two, and the founder cannot fake it', $q$SELECT 1 FROM startup_reply_stats(ARRAY['51000000-0000-0000-0000-000000000001']::uuid[]) WHERE median_days = 2.0$q$, 1);

-- Weekly investor email.
DELETE FROM notifications; DELETE FROM investor_profiles;
SELECT tests.count_is('investor without preferences gets the first one', $q$SELECT 1 WHERE queue_investor_digests() = 1$q$, 1);
SELECT tests.count_is('and not again the next day', $q$SELECT 1 WHERE queue_investor_digests() = 0$q$, 1);
DELETE FROM notifications;
UPDATE startups SET industry = 'Fintech / Payments';
INSERT INTO investor_profiles (user_id, preferred_industries) VALUES ('c1000000-0000-0000-0000-00000000000c', '{FinTech}');
SELECT tests.count_is('sectors match like the Discover filter', $q$SELECT 1 WHERE queue_investor_digests() = 1$q$, 1);
UPDATE investor_profiles SET preferred_industries = '{Gaming}', last_digest_at = NULL; DELETE FROM notifications;
SELECT tests.count_is('another sector stays out', $q$SELECT 1 WHERE queue_investor_digests() = 0$q$, 1);

SELECT CASE WHEN ok THEN ' PASS ' ELSE '*FAIL*' END AS result, name, expected, outcome FROM tests.results ORDER BY seq;
SELECT count(*) FILTER (WHERE ok) AS passed, count(*) FILTER (WHERE NOT ok) AS failed, count(*) AS total FROM tests.results \gset
\echo :passed passed, :failed failed, :total total
DO $$ BEGIN IF EXISTS (SELECT 1 FROM tests.results WHERE NOT ok) THEN RAISE EXCEPTION 'Notification gap tests failed'; END IF; END $$;

ROLLBACK;
