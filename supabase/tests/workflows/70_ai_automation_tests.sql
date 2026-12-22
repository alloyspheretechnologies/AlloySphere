-- Tests for 20261222000044_ai_automation.sql. Run by scripts/test-rls.sh
-- after the migration. Rolled back at the end.
BEGIN;
TRUNCATE tests.results;

\set alice_uid 'a0000000-0000-0000-0000-00000000000a'
\set bob_uid   'b0000000-0000-0000-0000-00000000000b'
\set carol_uid 'c0000000-0000-0000-0000-00000000000c'
\set mal_uid   'd0000000-0000-0000-0000-00000000000d'

DELETE FROM notifications;
DELETE FROM pitch_requests;
DELETE FROM applications;
UPDATE opportunities SET status = 'open', pay_unpaid = false, commitment = 'full_time';
INSERT INTO applications (id, opportunity_id, applicant_id, startup_id, status) VALUES
  ('a9000000-0000-0000-0000-0000000000a1', '01000000-0000-0000-0000-000000000001', 'b1000000-0000-0000-0000-00000000000b', '51000000-0000-0000-0000-000000000001', 'applied');

INSERT INTO ai_actions (id, profile_id, startup_id, kind, payload, summary, source, expires_at) VALUES
  ('ac000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-00000000000a', '51000000-0000-0000-0000-000000000001', 'startup_update', '{"title":"Shipped payments","content":"UPI works","update_type":"milestone"}', 'u', 'connector', now() + interval '1 day'),
  ('ac000000-0000-0000-0000-000000000002', 'a1000000-0000-0000-0000-00000000000a', '51000000-0000-0000-0000-000000000001', 'job_post', '{"title":"Backend Intern","description":"d","commitment":"internship","required_skills":["Go","SQL"],"salary_min":15000,"salary_period":"month"}', 'j', 'connector', now() + interval '1 day'),
  ('ac000000-0000-0000-0000-000000000003', 'a1000000-0000-0000-0000-00000000000a', '51000000-0000-0000-0000-000000000001', 'job_post', '{"title":"Hidden Pay Role","description":"d","commitment":"full_time"}', 'j', 'connector', now() + interval '1 day'),
  ('ac000000-0000-0000-0000-000000000004', 'a1000000-0000-0000-0000-00000000000a', '51000000-0000-0000-0000-000000000001', 'application_decision', '{"application_id":"a9000000-0000-0000-0000-0000000000a1","status":"interview","note":"Free Friday?"}', 'd', 'connector', now() + interval '1 day'),
  ('ac000000-0000-0000-0000-000000000005', 'a1000000-0000-0000-0000-00000000000a', '51000000-0000-0000-0000-000000000001', 'investor_pitch', '{"investor_id":"c1000000-0000-0000-0000-00000000000c","message":"Hello","share_data_room":true}', 'p', 'connector', now() + interval '1 day'),
  -- Alice drafting for a startup she does not own (Echo)
  ('ac000000-0000-0000-0000-000000000006', 'a1000000-0000-0000-0000-00000000000a', '52000000-0000-0000-0000-000000000002', 'startup_update', '{"title":"Fake","content":"x"}', 'u', 'connector', now() + interval '1 day'),
  ('ac000000-0000-0000-0000-000000000007', 'a1000000-0000-0000-0000-00000000000a', '51000000-0000-0000-0000-000000000001', 'startup_update', '{"title":"Old","content":"x"}', 'u', 'connector', now() - interval '1 day'),
  ('ac000000-0000-0000-0000-000000000008', 'b1000000-0000-0000-0000-00000000000b', NULL, 'job_application', '{"opportunity_id":"02000000-0000-0000-0000-000000000002","note":"Hi","match_score":80}', 'a', 'connector', now() + interval '1 day');

-- Nothing is public while drafts are pending
SELECT tests.count_is('pending: nothing published', $q$ SELECT 1 FROM startup_updates WHERE title = 'Shipped payments' $q$, 0);

SELECT tests.login(:'mal_uid');
SET ROLE authenticated;
SELECT tests.count_is('other user: sees no drafts', $q$ SELECT 1 FROM ai_actions $q$, 0);
SELECT tests.blocked('other user: cannot approve', $q$ SELECT approve_ai_action('ac000000-0000-0000-0000-000000000001') $q$);
SELECT tests.blocked('other user: cannot create a draft for Alice', $q$ INSERT INTO ai_actions (profile_id, kind, payload, summary, source) VALUES ('a1000000-0000-0000-0000-00000000000a', 'startup_update', '{}', 'x', 'connector') $q$);
SELECT tests.blocked('clients: cannot read connections', $q$ SELECT * FROM mcp_connections $q$);
SELECT tests.blocked('clients: cannot read sign-in requests', $q$ SELECT * FROM mcp_auth_requests $q$);
SELECT tests.blocked('clients: cannot read or add OAuth clients', $q$ INSERT INTO mcp_clients (name, redirect_uris) VALUES ('x', '{https://x.test}') $q$);
SELECT tests.blocked('clients: cannot call autopilot_apply', $q$ SELECT autopilot_apply('b1000000-0000-0000-0000-00000000000b', '02000000-0000-0000-0000-000000000002', 'x', 100) $q$);
RESET ROLE;
SELECT tests.login(NULL);
SET ROLE anon;
SELECT tests.blocked('anon: cannot read drafts', $q$ SELECT * FROM ai_actions $q$);
SELECT tests.blocked('anon: cannot approve', $q$ SELECT approve_ai_action('ac000000-0000-0000-0000-000000000001') $q$);
RESET ROLE;

SELECT tests.login(:'alice_uid');
SET ROLE authenticated;
SELECT tests.allowed('founder: edits a pending draft', $q$ UPDATE ai_actions SET payload = payload || '{"content":"UPI and cards work"}' WHERE id = 'ac000000-0000-0000-0000-000000000001' $q$);
SELECT tests.blocked('founder: cannot move a draft to another startup', $q$ UPDATE ai_actions SET startup_id = '52000000-0000-0000-0000-000000000002' WHERE id = 'ac000000-0000-0000-0000-000000000001' $q$);
SELECT tests.blocked('founder: cannot delete drafts', $q$ DELETE FROM ai_actions $q$);
SELECT tests.allowed('founder: approves an update', $q$ SELECT approve_ai_action('ac000000-0000-0000-0000-000000000001') $q$);
SELECT tests.count_is('update: on the startup page, as edited', $q$ SELECT 1 FROM startup_updates WHERE title = 'Shipped payments' AND content = 'UPI and cards work' AND update_type = 'milestone' $q$, 1);
SELECT tests.count_is('update: on the feed', $q$ SELECT 1 FROM posts WHERE content LIKE 'Shipped payments%' AND type = 'milestone' $q$, 1);
SELECT tests.blocked('founder: cannot approve twice', $q$ SELECT approve_ai_action('ac000000-0000-0000-0000-000000000001') $q$);
SELECT tests.blocked('founder: cannot reopen a decided draft', $q$ UPDATE ai_actions SET status = 'pending' WHERE id = 'ac000000-0000-0000-0000-000000000001' $q$);
SELECT tests.allowed('founder: approves a role', $q$ SELECT approve_ai_action('ac000000-0000-0000-0000-000000000002') $q$);
SELECT tests.count_is('role: live with its skills and pay', $q$ SELECT 1 FROM opportunities WHERE title = 'Backend Intern' AND required_skills = '{Go,SQL}' AND salary_min = 15000 AND salary_period = 'month' AND status = 'open' $q$, 1);
SELECT tests.blocked('founder: a role with no pay is still refused', $q$ SELECT approve_ai_action('ac000000-0000-0000-0000-000000000003') $q$);
SELECT tests.count_is('refused draft stays pending', $q$ SELECT 1 FROM ai_actions WHERE id = 'ac000000-0000-0000-0000-000000000003' AND status = 'pending' $q$, 1);
SELECT tests.allowed('founder: approves an applicant decision', $q$ SELECT approve_ai_action('ac000000-0000-0000-0000-000000000004') $q$);
SELECT tests.count_is('decision: applicant moved to interview with the note', $q$ SELECT 1 FROM applications WHERE id = 'a9000000-0000-0000-0000-0000000000a1' AND status = 'interview' AND founder_note = 'Free Friday?' $q$, 1);
SELECT tests.allowed('founder: approves a pitch', $q$ SELECT approve_ai_action('ac000000-0000-0000-0000-000000000005') $q$);
SELECT tests.blocked('founder: cannot post for a startup they do not own', $q$ SELECT approve_ai_action('ac000000-0000-0000-0000-000000000006') $q$);
SELECT tests.blocked('founder: an expired draft is refused', $q$ SELECT approve_ai_action('ac000000-0000-0000-0000-000000000007') $q$);
RESET ROLE;
SELECT tests.count_is('pitch: investor was notified', $q$ SELECT 1 FROM notifications WHERE user_id = 'c1000000-0000-0000-0000-00000000000c' AND type = 'pitch_request_received' $q$, 1);
SELECT tests.count_is('pitch: data room shared for 30 days', $q$ SELECT 1 FROM data_room_access WHERE investor_id = 'c0000000-0000-0000-0000-00000000000c' AND status = 'active' AND expires_at BETWEEN now() + interval '29 days' AND now() + interval '31 days' $q$, 1);

-- Founder intro limit (5 pending) applies to approved drafts too
INSERT INTO auth.users (id, email, raw_user_meta_data)
  SELECT ('f0000000-0000-0000-0000-00000000000' || n)::uuid, 'inv' || n || '@example.test', '{"full_name":"Inv"}' FROM generate_series(1, 5) n;
UPDATE profiles SET role = 'investor' WHERE user_id::text LIKE 'f0000000%';
INSERT INTO ai_actions (profile_id, startup_id, kind, payload, summary, source)
  SELECT 'a1000000-0000-0000-0000-00000000000a', '51000000-0000-0000-0000-000000000001', 'investor_pitch', jsonb_build_object('investor_id', id, 'message', 'Hi'), 'bulk', 'connector'
  FROM profiles WHERE user_id::text LIKE 'f0000000%';
SELECT tests.login(:'alice_uid');
SET ROLE authenticated;
SELECT tests.try(format('SELECT approve_ai_action(%L)', id)) FROM ai_actions WHERE summary = 'bulk';
SELECT tests.count_is('pitch: AI drafts cannot get past the 5 pending limit', $q$ SELECT 1 FROM pitch_requests WHERE initiated_by = 'founder' AND status = 'pending' $q$, 5);
RESET ROLE;

-- Pitch reports
SELECT tests.login(:'carol_uid');
SET ROLE authenticated;
SELECT tests.allowed('investor: saves a report on their own pitch', $q$ INSERT INTO pitch_reports (pitch_request_id, investor_id, report) SELECT id, investor_id, '{"summary":"x"}' FROM pitch_requests WHERE investor_id = 'c1000000-0000-0000-0000-00000000000c' $q$);
RESET ROLE;
SELECT tests.login(:'alice_uid');
SET ROLE authenticated;
SELECT tests.count_is('founder: cannot see the investor report', $q$ SELECT 1 FROM pitch_reports $q$, 0);
SELECT tests.blocked('founder: cannot write a report', $q$ INSERT INTO pitch_reports (pitch_request_id, investor_id, report) SELECT id, investor_id, '{"summary":"great"}' FROM pitch_requests WHERE investor_id <> 'c1000000-0000-0000-0000-00000000000c' LIMIT 1 $q$);
RESET ROLE;

-- Talent
SELECT tests.login(:'bob_uid');
SET ROLE authenticated;
SELECT tests.allowed('talent: approves an application draft', $q$ SELECT approve_ai_action('ac000000-0000-0000-0000-000000000008') $q$);
SELECT tests.count_is('talent: the application was sent and labelled', $q$ SELECT 1 FROM applications WHERE applicant_id = 'b1000000-0000-0000-0000-00000000000b' AND metadata->>'source' = 'ai_draft' $q$, 1);
SELECT tests.blocked('talent: minimum score has a floor', $q$ INSERT INTO ai_settings (profile_id, apply_mode, apply_min_score) VALUES ('b1000000-0000-0000-0000-00000000000b', 'auto', 10) $q$);
SELECT tests.blocked('talent: weekly limit has a ceiling', $q$ INSERT INTO ai_settings (profile_id, apply_mode, apply_weekly_limit) VALUES ('b1000000-0000-0000-0000-00000000000b', 'auto', 50) $q$);
SELECT tests.allowed('talent: turns on drafts', $q$ INSERT INTO ai_settings (profile_id, apply_mode, apply_min_score, apply_weekly_limit) VALUES ('b1000000-0000-0000-0000-00000000000b', 'draft', 70, 1) $q$);
SELECT tests.blocked('talent: cannot write someone else''s settings', $q$ INSERT INTO ai_settings (profile_id, apply_mode) VALUES ('d1000000-0000-0000-0000-00000000000d', 'auto') $q$);
RESET ROLE;
DELETE FROM applications;
SELECT tests.blocked('auto-apply: refused in draft mode', $q$ SELECT autopilot_apply('b1000000-0000-0000-0000-00000000000b', '02000000-0000-0000-0000-000000000002', 'n', 90) $q$);
UPDATE ai_settings SET apply_mode = 'auto', apply_commitments = '{internship}';
SELECT tests.blocked('auto-apply: refused below the score', $q$ SELECT autopilot_apply('b1000000-0000-0000-0000-00000000000b', '02000000-0000-0000-0000-000000000002', 'n', 60) $q$);
SELECT tests.blocked('auto-apply: respects the job type', $q$ SELECT autopilot_apply('b1000000-0000-0000-0000-00000000000b', '02000000-0000-0000-0000-000000000002', 'n', 90) $q$);
UPDATE ai_settings SET apply_commitments = '{}';
UPDATE opportunities SET pay_unpaid = true WHERE id = '02000000-0000-0000-0000-000000000002';
SELECT tests.blocked('auto-apply: skips unpaid roles by default', $q$ SELECT autopilot_apply('b1000000-0000-0000-0000-00000000000b', '02000000-0000-0000-0000-000000000002', 'n', 90) $q$);
UPDATE opportunities SET pay_unpaid = false;
SELECT tests.allowed('auto-apply: sends a matching role', $q$ SELECT autopilot_apply('b1000000-0000-0000-0000-00000000000b', '02000000-0000-0000-0000-000000000002', 'n', 90) $q$);
SELECT tests.count_is('auto-apply: labelled for the founder', $q$ SELECT 1 FROM applications WHERE metadata->>'source' = 'autopilot' AND metadata->>'match_score' = '90' AND status = 'applied' $q$, 1);
SELECT tests.count_is('auto-apply: the person was told', $q$ SELECT 1 FROM notifications WHERE type = 'auto_applied' AND user_id = 'b1000000-0000-0000-0000-00000000000b' $q$, 1);
DELETE FROM applications;
SELECT tests.blocked('auto-apply: weekly limit holds even after deleting', $q$ SELECT autopilot_apply('b1000000-0000-0000-0000-00000000000b', '01000000-0000-0000-0000-000000000001', 'n', 90) $q$);

SELECT CASE WHEN ok THEN ' PASS ' ELSE '*FAIL*' END AS result, name, expected, outcome FROM tests.results ORDER BY seq;
SELECT count(*) FILTER (WHERE ok) AS passed, count(*) FILTER (WHERE NOT ok) AS failed, count(*) AS total FROM tests.results \gset
\echo :passed passed, :failed failed, :total total
DO $$ BEGIN IF EXISTS (SELECT 1 FROM tests.results WHERE NOT ok) THEN RAISE EXCEPTION 'AI automation tests failed'; END IF; END $$;

ROLLBACK;
