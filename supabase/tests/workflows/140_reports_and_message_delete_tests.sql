-- Tests for 20270101000051_reports_and_message_delete.sql. Run by
-- scripts/test-rls.sh after the migration. Rolled back at the end.
-- Alice and Bob talk; Carol is not in the conversation.
BEGIN;
TRUNCATE tests.results;
DELETE FROM notifications;
INSERT INTO conversations (id, type, created_by) VALUES ('0c000000-0000-0000-0000-0000000000c1', 'direct', 'a1000000-0000-0000-0000-00000000000a');
INSERT INTO conversation_participants (conversation_id, user_id) VALUES
  ('0c000000-0000-0000-0000-0000000000c1', 'a1000000-0000-0000-0000-00000000000a'),
  ('0c000000-0000-0000-0000-0000000000c1', 'b1000000-0000-0000-0000-00000000000b');
INSERT INTO messages (id, conversation_id, sender_id, content, created_at) VALUES
  ('0d000000-0000-0000-0000-0000000000d1', '0c000000-0000-0000-0000-0000000000c1', 'b1000000-0000-0000-0000-00000000000b', 'First', now() - interval '1 hour'),
  ('0d000000-0000-0000-0000-0000000000d2', '0c000000-0000-0000-0000-0000000000c1', 'a1000000-0000-0000-0000-00000000000a', 'Oops', now());
SELECT tests.count_is('the message made a notification', $q$SELECT 1 FROM notifications WHERE body = 'Oops'$q$, 1);

SET ROLE authenticated;
SELECT tests.login('b0000000-0000-0000-0000-00000000000b');
SELECT tests.blocked('the other person cannot delete it', $$DELETE FROM messages WHERE id = '0d000000-0000-0000-0000-0000000000d2'$$);
SELECT tests.login('c0000000-0000-0000-0000-00000000000c');
SELECT tests.blocked('an outsider cannot delete it', $$DELETE FROM messages WHERE id = '0d000000-0000-0000-0000-0000000000d2'$$);
SELECT tests.login('a0000000-0000-0000-0000-00000000000a');
SELECT tests.allowed('the sender deletes it', $$DELETE FROM messages WHERE id = '0d000000-0000-0000-0000-0000000000d2'$$);
SELECT tests.blocked('members cannot write reports directly', $$INSERT INTO reports (kind, target_id, target_name, reason) VALUES ('post', gen_random_uuid(), 'x', 'spam')$$);
SELECT tests.blocked('members cannot read reports', $$SELECT * FROM reports$$);
RESET ROLE;
SELECT tests.count_is('its notification is gone, the other stays', $q$SELECT 1 FROM notifications WHERE type = 'message' AND body = 'First'$q$, 1);
SELECT tests.count_is('no copy of the deleted text is left', $q$SELECT 1 FROM notifications WHERE body = 'Oops'$q$, 0);
SELECT tests.count_is('the last message time moved back', $q$SELECT 1 FROM conversations c JOIN messages m ON m.conversation_id = c.id AND m.content = 'First' WHERE c.last_message_at = m.created_at$q$, 1);

SET ROLE service_role;
SELECT tests.allowed('the server saves a report', $$INSERT INTO reports (reporter_id, kind, target_id, target_name, reason) VALUES ('b1000000-0000-0000-0000-00000000000b', 'post', gen_random_uuid(), 'Post by A', 'spam')$$);
RESET ROLE;
SELECT tests.login(NULL);
SELECT tests.allowed('someone with messages and reports can delete their account', $$DELETE FROM auth.users WHERE id = 'b0000000-0000-0000-0000-00000000000b'$$);
SELECT tests.count_is('the report stays without them', 'SELECT 1 FROM reports WHERE reporter_id IS NULL', 1);

SELECT CASE WHEN ok THEN ' PASS ' ELSE '*FAIL*' END AS result, name, expected, outcome FROM tests.results ORDER BY seq;
SELECT count(*) FILTER (WHERE ok) AS passed, count(*) FILTER (WHERE NOT ok) AS failed, count(*) AS total FROM tests.results \gset
\echo :passed passed, :failed failed, :total total
DO $$ BEGIN IF EXISTS (SELECT 1 FROM tests.results WHERE NOT ok) THEN RAISE EXCEPTION 'Reports and message delete tests failed'; END IF; END $$;

ROLLBACK;
