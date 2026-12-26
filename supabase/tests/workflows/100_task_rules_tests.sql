-- Tests for 20261226000047_task_rules.sql. Run by scripts/test-rls.sh after the
-- migration. Rolled back at the end. Alice owns the startup, Bob is on her
-- team, Carol is a stranger.
BEGIN;
TRUNCATE tests.results;
\set startup '''51000000-0000-0000-0000-000000000001'''
\set bob '''b1000000-0000-0000-0000-00000000000b'''
\set carol '''c1000000-0000-0000-0000-00000000000c'''

DELETE FROM startup_members WHERE startup_id = :startup AND role <> 'owner';
INSERT INTO startup_members (startup_id, user_id, role, status) VALUES (:startup, :bob, 'member', 'active');
DELETE FROM notifications;
CREATE FUNCTION tests.ws() RETURNS uuid LANGUAGE sql SECURITY DEFINER AS $$ SELECT id FROM public.workspaces WHERE startup_id = '51000000-0000-0000-0000-000000000001' $$;
GRANT EXECUTE ON FUNCTION tests.ws() TO authenticated;

SET ROLE authenticated;
SELECT tests.login('a0000000-0000-0000-0000-00000000000a');
SELECT tests.blocked('owner cannot give a task to a stranger',
  $$INSERT INTO tasks (workspace_id, title, assignee_id) VALUES (tests.ws(), 'Buy my course', 'c1000000-0000-0000-0000-00000000000c')$$);
SELECT tests.allowed('owner gives a task to a teammate',
  $$INSERT INTO tasks (id, workspace_id, title, assignee_id, reporter_id) VALUES ('7a000000-0000-0000-0000-000000000001', tests.ws(), 'Solder the board', 'b1000000-0000-0000-0000-00000000000b', 'c1000000-0000-0000-0000-00000000000c')$$);
SELECT tests.count_is('the author is the person who made it, whatever they send',
  $$SELECT 1 FROM tasks WHERE id = '7a000000-0000-0000-0000-000000000001' AND reporter_id = auth_profile_id()$$, 1);
SELECT tests.blocked('owner cannot pass a task on to a stranger',
  $$UPDATE tasks SET assignee_id = 'c1000000-0000-0000-0000-00000000000c' WHERE id = '7a000000-0000-0000-0000-000000000001'$$);
SELECT tests.allowed('owner gives a task to themselves',
  $$INSERT INTO tasks (workspace_id, title, assignee_id) VALUES (tests.ws(), 'Mine', auth_profile_id())$$);
SELECT tests.blocked('a task needs a title',
  $$INSERT INTO tasks (workspace_id, title) VALUES (tests.ws(), '   ')$$);

SELECT tests.login('c0000000-0000-0000-0000-00000000000c');
SELECT tests.count_is('a stranger sees no tasks', $$SELECT 1 FROM tasks$$, 0);
SELECT tests.blocked('a stranger cannot add a task', $$INSERT INTO tasks (workspace_id, title) VALUES (tests.ws(), 'Hi')$$);
SELECT tests.blocked('a stranger cannot change a task', $$UPDATE tasks SET status = 'done'$$);

SELECT tests.login('b0000000-0000-0000-0000-00000000000b');
SELECT tests.allowed('a teammate finishes the task',
  $$UPDATE tasks SET status = 'done' WHERE id = '7a000000-0000-0000-0000-000000000001'$$);
RESET ROLE;

SELECT tests.count_is('one notification to the teammate, with a link',
  $q$SELECT 1 FROM notifications WHERE user_id = 'b1000000-0000-0000-0000-00000000000b' AND type = 'task_assigned' AND data->>'link' = '/workspace/tasks'$q$, 1);
SELECT tests.count_is('the author hears that it is finished',
  $q$SELECT 1 FROM notifications WHERE user_id = 'a1000000-0000-0000-0000-00000000000a' AND type = 'task_updated' AND title = 'Task finished'$q$, 1);
SELECT tests.count_is('nobody else is told anything', 'SELECT 1 FROM notifications', 2);

-- Someone who leaves keeps their name on old work but gets nothing new.
UPDATE startup_members SET status = 'removed' WHERE startup_id = :startup AND user_id = :bob;
SET ROLE authenticated;
SELECT tests.login('a0000000-0000-0000-0000-00000000000a');
SELECT tests.allowed('a former teammate''s task can still be reopened',
  $$UPDATE tasks SET status = 'todo' WHERE id = '7a000000-0000-0000-0000-000000000001'$$);
SELECT tests.blocked('no new tasks for a former teammate',
  $$INSERT INTO tasks (workspace_id, title, assignee_id) VALUES (tests.ws(), 'Again', 'b1000000-0000-0000-0000-00000000000b')$$);
RESET ROLE;

-- Deleting accounts, as the server does it.
SELECT tests.login(NULL);
SELECT tests.allowed('a teammate with tasks can delete their account', $$DELETE FROM auth.users WHERE id = 'b0000000-0000-0000-0000-00000000000b'$$);
SELECT tests.allowed('a founder whose team has tasks can delete their account', $$DELETE FROM auth.users WHERE id = 'a0000000-0000-0000-0000-00000000000a'$$);
SELECT tests.count_is('the tasks go with the startup', 'SELECT 1 FROM tasks', 0);

SELECT CASE WHEN ok THEN ' PASS ' ELSE '*FAIL*' END AS result, name, expected, outcome FROM tests.results ORDER BY seq;
SELECT count(*) FILTER (WHERE ok) AS passed, count(*) FILTER (WHERE NOT ok) AS failed, count(*) AS total FROM tests.results \gset
\echo :passed passed, :failed failed, :total total
DO $$ BEGIN IF EXISTS (SELECT 1 FROM tests.results WHERE NOT ok) THEN RAISE EXCEPTION 'Task rule tests failed'; END IF; END $$;

ROLLBACK;
