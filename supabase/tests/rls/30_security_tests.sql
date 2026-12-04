-- Database security regression tests.
-- Run with:  psql -v strict=1 -f 30_security_tests.sql   (fails on any broken rule)
--            psql -v strict=0 -f 30_security_tests.sql   (report only)
-- Everything runs in a transaction that is rolled back.
\if :{?strict}
\else
\set strict 1
\endif

BEGIN;
TRUNCATE tests.results;

-- Ids
\set alice_uid   'a0000000-0000-0000-0000-00000000000a'
\set bob_uid     'b0000000-0000-0000-0000-00000000000b'
\set carol_uid   'c0000000-0000-0000-0000-00000000000c'
\set mallory_uid 'd0000000-0000-0000-0000-00000000000d'
\set erin_uid    'e0000000-0000-0000-0000-00000000000e'

-- ============================================================
-- Signed-out visitor (anon)
-- ============================================================
SELECT tests.login(NULL);
SET ROLE anon;
SELECT tests.count_is('anon: cannot list private profiles (only opted-in public ones)', $q$ SELECT 1 FROM profiles $q$, 0);
SELECT tests.count_is('anon: cannot read investor profiles', $q$ SELECT 1 FROM investor_profiles $q$, 0);
SELECT tests.blocked('anon: cannot read application pipeline (cover letters)', $q$ SELECT 1 FROM application_pipeline_view $q$);
SELECT tests.blocked('anon: cannot read startup dashboard view', $q$ SELECT 1 FROM startup_dashboard_view $q$);
SELECT tests.blocked('anon: cannot call create_notification RPC', $q$ SELECT create_notification('a1000000-0000-0000-0000-00000000000a', 'message', 'phish', 'click', '{}') $q$);
SELECT tests.blocked('anon: cannot call refresh_all_startup_rankings RPC', $q$ SELECT refresh_all_startup_rankings() $q$);
SELECT tests.blocked('anon: cannot write startup_rankings', $q$ UPDATE startup_rankings SET score = 9999 $q$);
SELECT tests.count_is('anon: cannot read messages', $q$ SELECT 1 FROM messages $q$, 0);
SELECT tests.count_is('anon: cannot list resumes in storage', $q$ SELECT 1 FROM storage.objects WHERE bucket_id = 'profile_documents' $q$, 0);
RESET ROLE;

-- ============================================================
-- Mallory: an ordinary signed-in talent user acting maliciously
-- ============================================================
SELECT tests.login(:'mallory_uid');
SET ROLE authenticated;

-- Privilege escalation
SELECT tests.blocked('mallory: cannot make herself admin', $q$ UPDATE profiles SET role = 'admin' WHERE user_id = auth.uid() $q$);
SELECT tests.blocked('mallory: cannot switch role after onboarding', $q$ UPDATE profiles SET role = 'founder' WHERE user_id = auth.uid() $q$);
SELECT tests.blocked('mallory: cannot edit another user''s profile', $q$ UPDATE profiles SET bio = 'pwned' WHERE user_id = 'a0000000-0000-0000-0000-00000000000a' $q$);
SELECT tests.allowed('mallory: can still edit her own bio', $q$ UPDATE profiles SET bio = 'hello' WHERE user_id = auth.uid() $q$);

-- Messaging
SELECT tests.count_is('mallory: cannot read other people''s messages', $q$ SELECT 1 FROM messages $q$, 0);
SELECT tests.count_is('mallory: cannot see other conversations', $q$ SELECT 1 FROM conversations $q$, 0);
SELECT tests.blocked('mallory: cannot join someone else''s conversation', $q$ INSERT INTO conversation_participants (conversation_id, user_id) VALUES ('c0a00000-0000-0000-0000-000000000001', 'd1000000-0000-0000-0000-00000000000d') $q$);
SELECT tests.blocked('mallory: cannot post into someone else''s conversation', $q$ INSERT INTO messages (conversation_id, sender_id, content) VALUES ('c0a00000-0000-0000-0000-000000000001', 'd1000000-0000-0000-0000-00000000000d', 'hi') $q$);

-- Applications / IDOR
SELECT tests.count_is('mallory: cannot read Bob''s application', $q$ SELECT 1 FROM applications $q$, 0);
SELECT tests.count_is('mallory: cannot read application pipeline view', $q$ SELECT 1 FROM application_pipeline_view $q$, 0);
SELECT tests.blocked('mallory: cannot apply with status accepted', $q$ INSERT INTO applications (opportunity_id, applicant_id, startup_id, status) VALUES ('02000000-0000-0000-0000-000000000002', 'd1000000-0000-0000-0000-00000000000d', '52000000-0000-0000-0000-000000000002', 'accepted') $q$);
SELECT tests.blocked('mallory: cannot apply to a mismatched startup/opportunity pair', $q$ INSERT INTO applications (opportunity_id, applicant_id, startup_id) VALUES ('02000000-0000-0000-0000-000000000002', 'd1000000-0000-0000-0000-00000000000d', '51000000-0000-0000-0000-000000000001') $q$);
SELECT tests.allowed('mallory: can apply normally', $q$ INSERT INTO applications (opportunity_id, applicant_id, startup_id) VALUES ('02000000-0000-0000-0000-000000000002', 'd1000000-0000-0000-0000-00000000000d', '52000000-0000-0000-0000-000000000002') $q$);
SELECT tests.blocked('mallory: cannot accept her own application', $q$ UPDATE applications SET status = 'accepted' WHERE applicant_id = 'd1000000-0000-0000-0000-00000000000d' $q$);
SELECT tests.allowed('mallory: can withdraw her own application', $q$ UPDATE applications SET status = 'withdrawn' WHERE applicant_id = 'd1000000-0000-0000-0000-00000000000d' $q$);

-- Notifications, rankings, RPC
SELECT tests.blocked('mallory: cannot send notifications via RPC', $q$ SELECT create_notification('a1000000-0000-0000-0000-00000000000a', 'message', 'phish', 'click', '{}') $q$);
SELECT tests.blocked('mallory: cannot insert notifications for others', $q$ INSERT INTO notifications (user_id, type, title) VALUES ('a1000000-0000-0000-0000-00000000000a', 'message', 'phish') $q$);
SELECT tests.count_is('mallory: cannot read Alice''s notifications', $q$ SELECT 1 FROM notifications $q$, 0);
SELECT tests.blocked('mallory: cannot rewrite startup rankings', $q$ UPDATE startup_rankings SET score = 9999 $q$);
SELECT tests.blocked('mallory: cannot call update_startup_ranking RPC', $q$ SELECT update_startup_ranking('51000000-0000-0000-0000-000000000001') $q$);

-- Startups / teams
SELECT tests.blocked('mallory: cannot edit Alpha', $q$ UPDATE startups SET name = 'pwned' WHERE id = '51000000-0000-0000-0000-000000000001' $q$);
SELECT tests.blocked('mallory: cannot add herself to Alpha''s team', $q$ INSERT INTO startup_members (startup_id, user_id, role, status) VALUES ('51000000-0000-0000-0000-000000000001', 'd1000000-0000-0000-0000-00000000000d', 'admin', 'active') $q$);
SELECT tests.count_is('mallory: cannot see Alpha''s workspace', $q$ SELECT 1 FROM workspaces WHERE startup_id = '51000000-0000-0000-0000-000000000001' $q$, 0);

-- Pitch requests
SELECT tests.count_is('mallory: cannot read others'' pitch requests', $q$ SELECT 1 FROM pitch_requests $q$, 0);
SELECT tests.blocked('mallory (talent): cannot create pitch requests', $q$ INSERT INTO pitch_requests (investor_id, startup_id, founder_id) VALUES ('d1000000-0000-0000-0000-00000000000d', '52000000-0000-0000-0000-000000000002', 'e1000000-0000-0000-0000-00000000000e') $q$);

-- Data room and storage
SELECT tests.count_is('mallory: cannot read data room documents', $q$ SELECT 1 FROM startup_documents $q$, 0);
SELECT tests.blocked('mallory: cannot grant herself data room access', $q$ INSERT INTO data_room_access (startup_id, investor_id, granted_by) VALUES ('51000000-0000-0000-0000-000000000001', auth.uid(), auth.uid()) $q$);
SELECT tests.count_is('mallory: cannot read Bob''s resume', $q$ SELECT 1 FROM storage.objects WHERE bucket_id = 'profile_documents' $q$, 0);
SELECT tests.count_is('mallory: cannot read Alpha''s startup documents', $q$ SELECT 1 FROM storage.objects WHERE bucket_id = 'startup_documents' $q$, 0);
SELECT tests.count_is('mallory: bookmarking Alpha does not unlock its pitch deck', $q$ SELECT 1 FROM storage.objects WHERE bucket_id = 'pitch-decks' $q$, 0);
SELECT tests.blocked('mallory (no startup): cannot upload startup documents', $q$ INSERT INTO storage.objects (bucket_id, name) VALUES ('startup_documents', 'd0000000-0000-0000-0000-00000000000d/x/evil.pdf') $q$);
SELECT tests.blocked('mallory: cannot upload into Bob''s resume folder', $q$ INSERT INTO storage.objects (bucket_id, name) VALUES ('profile_documents', 'b0000000-0000-0000-0000-00000000000b/resumes/evil.pdf') $q$);
SELECT tests.allowed('mallory: can upload into her own resume folder', $q$ INSERT INTO storage.objects (bucket_id, name) VALUES ('profile_documents', 'd0000000-0000-0000-0000-00000000000d/resumes/me.pdf') $q$);
RESET ROLE;

-- ============================================================
-- Bob: talent applicant
-- ============================================================
SELECT tests.login(:'bob_uid');
SET ROLE authenticated;
SELECT tests.count_is('bob: sees his own application', $q$ SELECT 1 FROM applications $q$, 1);
SELECT tests.count_is('bob: can read his own resume', $q$ SELECT 1 FROM storage.objects WHERE bucket_id = 'profile_documents' $q$, 1);
SELECT tests.count_is('bob: cannot read Alpha''s internal documents', $q$ SELECT 1 FROM startup_documents $q$, 0);
SELECT tests.count_is('bob: cannot read Alice and Carol''s messages', $q$ SELECT 1 FROM messages $q$, 0);
RESET ROLE;

-- ============================================================
-- Alice: founder and owner of Alpha
-- ============================================================
SELECT tests.login(:'alice_uid');
SET ROLE authenticated;
SELECT tests.count_is('alice: sees Bob''s application to Alpha', $q$ SELECT 1 FROM applications WHERE startup_id = '51000000-0000-0000-0000-000000000001' $q$, 1);
SELECT tests.count_is('alice: sees it in the pipeline view', $q$ SELECT 1 FROM application_pipeline_view $q$, 1);
SELECT tests.allowed('alice: can move Bob to reviewing', $q$ UPDATE applications SET status = 'reviewing', reviewed_at = now() WHERE id = 'a9000000-0000-0000-0000-000000000001' $q$);
SELECT tests.blocked('alice: cannot re-point Bob''s application to another applicant', $q$ UPDATE applications SET applicant_id = 'a1000000-0000-0000-0000-00000000000a' WHERE id = 'a9000000-0000-0000-0000-000000000001' $q$);
SELECT tests.count_is('alice: can read Bob''s resume (he applied to Alpha)', $q$ SELECT 1 FROM storage.objects WHERE bucket_id = 'profile_documents' AND name LIKE 'b0000000%' $q$, 1);
SELECT tests.count_is('alice: reads her own conversation messages', $q$ SELECT 1 FROM messages $q$, 1);
SELECT tests.count_is('alice: sees both data room documents', $q$ SELECT 1 FROM startup_documents $q$, 2);
SELECT tests.count_is('alice: sees the pitch deck in storage', $q$ SELECT 1 FROM storage.objects WHERE bucket_id = 'pitch-decks' $q$, 1);
SELECT tests.allowed('alice: can respond to the pitch request', $q$ UPDATE pitch_requests SET status = 'accepted', responded_at = now() WHERE id = '91000000-0000-0000-0000-000000000001' $q$);
SELECT tests.blocked('alice: cannot re-point the pitch request to another investor', $q$ UPDATE pitch_requests SET investor_id = 'd1000000-0000-0000-0000-00000000000d' WHERE id = '91000000-0000-0000-0000-000000000001' $q$);
SELECT tests.blocked('alice: cannot transfer startup ownership by editing owner_id', $q$ UPDATE startups SET owner_id = 'd1000000-0000-0000-0000-00000000000d' WHERE id = '51000000-0000-0000-0000-000000000001' $q$);
SELECT tests.allowed('alice: can edit her startup', $q$ UPDATE startups SET description = 'updated' WHERE id = '51000000-0000-0000-0000-000000000001' $q$);
SELECT tests.blocked('alice: cannot add a second owner', $q$ INSERT INTO startup_members (startup_id, user_id, role, status) VALUES ('51000000-0000-0000-0000-000000000001', 'b1000000-0000-0000-0000-00000000000b', 'owner', 'active') $q$);
SELECT tests.allowed('alice: can add Bob as a member (accepting an application)', $q$ INSERT INTO startup_members (startup_id, user_id, role, status) VALUES ('51000000-0000-0000-0000-000000000001', 'b1000000-0000-0000-0000-00000000000b', 'member', 'active') $q$);
SELECT tests.blocked('alice: cannot edit Echo (not her startup)', $q$ UPDATE startups SET name = 'x' WHERE id = '52000000-0000-0000-0000-000000000002' $q$);
SELECT tests.allowed('alice: can start a conversation with Erin', $q$ INSERT INTO conversations (id, type, created_by) VALUES ('c0a00000-0000-0000-0000-000000000002', 'direct', 'a1000000-0000-0000-0000-00000000000a') $q$);
SELECT tests.allowed('alice: can add participants to her new conversation', $q$ INSERT INTO conversation_participants (conversation_id, user_id) VALUES ('c0a00000-0000-0000-0000-000000000002', 'a1000000-0000-0000-0000-00000000000a'), ('c0a00000-0000-0000-0000-000000000002', 'e1000000-0000-0000-0000-00000000000e') $q$);
SELECT tests.allowed('alice: can send a message there', $q$ INSERT INTO messages (conversation_id, sender_id, content) VALUES ('c0a00000-0000-0000-0000-000000000002', 'a1000000-0000-0000-0000-00000000000a', 'hello') $q$);
SELECT tests.allowed('alice: can mark her notifications read', $q$ UPDATE notifications SET is_read = true WHERE user_id = 'a1000000-0000-0000-0000-00000000000a' $q$);
SELECT tests.blocked('alice: cannot rewrite a notification''s text/link', $q$ UPDATE notifications SET title = 'changed' WHERE user_id = 'a1000000-0000-0000-0000-00000000000a' $q$);
SELECT tests.allowed('alice: can upload startup documents into her own folder', $q$ INSERT INTO storage.objects (bucket_id, name) VALUES ('startup_documents', 'a0000000-0000-0000-0000-00000000000a/pitch/new.pdf') $q$);
SELECT tests.allowed('alice: likes still work (ranking trigger runs as owner)', $q$ INSERT INTO startup_likes (startup_id, user_id) VALUES ('52000000-0000-0000-0000-000000000002', 'a1000000-0000-0000-0000-00000000000a') $q$);
SELECT tests.allowed('alice: creating a startup still works (ranking row trigger)', $q$ INSERT INTO startups (owner_id, name, slug) VALUES ('a1000000-0000-0000-0000-00000000000a', 'Alpha Two', 'alpha-two') $q$);
RESET ROLE;

-- ============================================================
-- Carol: investor with data room access to Alpha
-- ============================================================
SELECT tests.login(:'carol_uid');
SET ROLE authenticated;
SELECT tests.count_is('carol: sees only investor-facing data room documents', $q$ SELECT 1 FROM startup_documents $q$, 1);
SELECT tests.count_is('carol: can read Alpha''s pitch deck via data room access', $q$ SELECT 1 FROM storage.objects WHERE bucket_id = 'pitch-decks' $q$, 1);
SELECT tests.count_is('carol: can read Alpha''s startup documents via data room access', $q$ SELECT 1 FROM storage.objects WHERE bucket_id = 'startup_documents' AND name LIKE '%/alpha.pdf' $q$, 1);
SELECT tests.count_is('carol: cannot read Bob''s resume', $q$ SELECT 1 FROM storage.objects WHERE bucket_id = 'profile_documents' $q$, 0);
SELECT tests.count_is('carol: reads her conversation with Alice', $q$ SELECT 1 FROM messages $q$, 1);
SELECT tests.blocked('carol: cannot respond to her own pitch request as founder', $q$ UPDATE pitch_requests SET status = 'accepted' WHERE id = '91000000-0000-0000-0000-000000000001' $q$);
SELECT tests.allowed('carol (investor): can request a pitch from Echo', $q$ INSERT INTO pitch_requests (investor_id, startup_id, founder_id) VALUES ('c1000000-0000-0000-0000-00000000000c', '52000000-0000-0000-0000-000000000002', 'e1000000-0000-0000-0000-00000000000e') $q$);
SELECT tests.blocked('carol: cannot address a pitch request to a non-owner', $q$ INSERT INTO pitch_requests (investor_id, startup_id, founder_id) VALUES ('c1000000-0000-0000-0000-00000000000c', '52000000-0000-0000-0000-000000000002', 'b1000000-0000-0000-0000-00000000000b') $q$);
SELECT tests.blocked('carol: cannot make herself admin', $q$ UPDATE profiles SET role = 'admin' WHERE user_id = auth.uid() $q$);
RESET ROLE;

-- ============================================================
-- New user during onboarding
-- ============================================================
INSERT INTO auth.users (id, email) VALUES ('f0000000-0000-0000-0000-00000000000f', 'new@example.test');
SELECT tests.login('f0000000-0000-0000-0000-00000000000f');
SET ROLE authenticated;
SELECT tests.allowed('new user: can pick founder before onboarding', $q$ UPDATE profiles SET role = 'founder' WHERE user_id = auth.uid() $q$);
SELECT tests.allowed('new user: can change mind to investor before onboarding', $q$ UPDATE profiles SET role = 'investor' WHERE user_id = auth.uid() $q$);
SELECT tests.blocked('new user: cannot pick admin during onboarding', $q$ UPDATE profiles SET role = 'admin' WHERE user_id = auth.uid() $q$);
SELECT tests.allowed('new user: can complete onboarding', $q$ UPDATE profiles SET onboarding_complete = true WHERE user_id = auth.uid() $q$);
RESET ROLE;

-- ============================================================
-- Trusted server (service role / SQL editor) can still administer
-- ============================================================
SELECT tests.login(NULL);
SET ROLE service_role;
SELECT tests.allowed('service_role: can grant admin (operator action)', $q$ UPDATE profiles SET role = 'admin' WHERE user_id = 'e0000000-0000-0000-0000-00000000000e' $q$);
SELECT tests.allowed('service_role: can create notifications', $q$ SELECT create_notification('a1000000-0000-0000-0000-00000000000a', 'message', 'System', 'ok', '{}') $q$);
RESET ROLE;

-- Admin (Erin was just promoted by the operator)
SELECT tests.login(:'erin_uid');
SET ROLE authenticated;
SELECT tests.count_is('admin: can read the waitlist', $q$ SELECT 1 FROM waitlist $q$, 0);
SELECT tests.count_is('admin: can see all applications', $q$ SELECT 1 FROM applications $q$, 2);
SELECT tests.blocked('admin: cannot demote herself through the API', $q$ UPDATE profiles SET role = 'founder' WHERE user_id = auth.uid() $q$);
RESET ROLE;

-- ============================================================
-- Summary
-- ============================================================
\pset footer off
SELECT CASE WHEN ok THEN 'PASS' ELSE 'FAIL' END AS result, name, expected, outcome
FROM tests.results ORDER BY seq;

SELECT count(*) FILTER (WHERE ok) AS passed, count(*) FILTER (WHERE NOT ok) AS failed, count(*) AS total
FROM tests.results \gset
\echo :passed passed, :failed failed, :total total

\if :strict
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM tests.results WHERE NOT ok) THEN
    RAISE EXCEPTION 'Database security tests failed';
  END IF;
END $$;
\endif
ROLLBACK;
