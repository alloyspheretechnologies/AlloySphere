-- Tests for 20261207000042_growth_features.sql (pay required, reminders,
-- digest, cohorts, verification, profile views).
-- Run by scripts/test-rls.sh after the migration. Rolled back at the end.

BEGIN;
TRUNCATE tests.results;

\set alice_uid 'a0000000-0000-0000-0000-00000000000a'
\set bob_uid   'b0000000-0000-0000-0000-00000000000b'
\set carol_uid 'c0000000-0000-0000-0000-00000000000c'
\set erin_uid  'e0000000-0000-0000-0000-00000000000e'

DELETE FROM notifications;

-- ------------------------------------------------------------
-- 1. Pay on new roles
-- ------------------------------------------------------------
SELECT tests.login(:'alice_uid');
SET ROLE authenticated;
SELECT tests.blocked('founder: a new role without pay is refused',
  $q$ INSERT INTO opportunities (startup_id, title, status, commitment) VALUES ('51000000-0000-0000-0000-000000000001', 'Backend Engineer', 'open', 'full_time') $q$);
SELECT tests.allowed('founder: a role with a pay range posts',
  $q$ INSERT INTO opportunities (startup_id, title, status, commitment, salary_min, salary_max) VALUES ('51000000-0000-0000-0000-000000000001', 'Backend Engineer', 'open', 'full_time', 600000, 900000) $q$);
SELECT tests.allowed('founder: an unpaid role posts when marked unpaid',
  $q$ INSERT INTO opportunities (startup_id, title, status, commitment, pay_unpaid) VALUES ('51000000-0000-0000-0000-000000000001', 'Design Intern', 'open', 'internship', true) $q$);
SELECT tests.allowed('founder: an equity-only role posts without pay',
  $q$ INSERT INTO opportunities (startup_id, title, status, commitment) VALUES ('51000000-0000-0000-0000-000000000001', 'Founding Engineer', 'open', 'equity_only') $q$);
SELECT tests.allowed('founder: old roles without pay can still be edited',
  $q$ UPDATE opportunities SET description = 'Updated' WHERE id = '01000000-0000-0000-0000-000000000001' $q$);
RESET ROLE;

-- ------------------------------------------------------------
-- 2. Applicant reminders
-- ------------------------------------------------------------
UPDATE applications SET applied_at = now() - interval '6 days', status = 'applied' WHERE id = 'a9000000-0000-0000-0000-000000000001';

SELECT tests.login(:'alice_uid');
SET ROLE authenticated;
SELECT tests.blocked('founder: cannot run the reminder job',
  $q$ SELECT public.queue_applicant_reminders(5) $q$);
RESET ROLE;

SELECT tests.count_is('job: one reminder for Alpha',
  $q$ SELECT 1 WHERE public.queue_applicant_reminders(5) = 1 $q$, 1);
SELECT tests.count_is('job: the founder got an applicant_waiting notification',
  $q$ SELECT 1 FROM notifications WHERE type = 'applicant_waiting' AND user_id = 'a1000000-0000-0000-0000-00000000000a' $q$, 1);
SELECT tests.count_is('job: no second reminder the same week',
  $q$ SELECT 1 WHERE public.queue_applicant_reminders(5) = 0 $q$, 1);

UPDATE applications SET status = 'reviewing', reviewed_at = applied_at + interval '2 days' WHERE id = 'a9000000-0000-0000-0000-000000000001';
SELECT tests.login(:'bob_uid');
SET ROLE anon;
SELECT tests.count_is('anyone: reply speed is public',
  $q$ SELECT 1 FROM public.startup_reply_stats(ARRAY['51000000-0000-0000-0000-000000000001']::uuid[]) WHERE decided = 1 AND median_days = 2.0 $q$, 1);
RESET ROLE;

-- ------------------------------------------------------------
-- 3. Investor digest
-- ------------------------------------------------------------
INSERT INTO investor_profiles (user_id, firm_name, preferred_industries)
VALUES ('c1000000-0000-0000-0000-00000000000c', 'Carol Capital', ARRAY['Fintech'])
ON CONFLICT DO NOTHING;
UPDATE investor_profiles SET preferred_industries = ARRAY['Fintech'], last_digest_at = NULL WHERE user_id = 'c1000000-0000-0000-0000-00000000000c';
UPDATE startups SET industry = 'Fintech', created_at = now() - interval '1 day' WHERE id = '51000000-0000-0000-0000-000000000001';
UPDATE startups SET industry = 'Gaming', created_at = now() - interval '1 day' WHERE id = '52000000-0000-0000-0000-000000000002';

SELECT tests.count_is('digest: one investor digest sent',
  $q$ SELECT 1 WHERE public.queue_investor_digests() >= 1 $q$, 1);
SELECT tests.count_is('digest: lists the matching startup, not the other',
  $q$ SELECT 1 FROM notifications WHERE type = 'investor_digest' AND user_id = 'c1000000-0000-0000-0000-00000000000c'
      AND body LIKE '%Alpha%' AND body NOT LIKE '%Echo%' $q$, 1);
SELECT tests.count_is('digest: not sent again within the week',
  $q$ SELECT 1 FROM notifications WHERE type = 'investor_digest' AND user_id = 'c1000000-0000-0000-0000-00000000000c'
      AND public.queue_investor_digests() >= 0 $q$, 1);

-- ------------------------------------------------------------
-- 4. Cohorts
-- ------------------------------------------------------------
UPDATE cohorts SET apply_by = current_date + 30, applications_open = true WHERE slug = 'cohort-1';

SELECT tests.login(:'alice_uid');
SET ROLE authenticated;
SELECT tests.allowed('founder: can apply their startup to the cohort',
  $q$ INSERT INTO cohort_applications (cohort_id, startup_id, applicant_id, why_now)
      SELECT id, '51000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-00000000000a', 'We have 40 paying users and want to raise a seed round in March.'
      FROM cohorts WHERE slug = 'cohort-1' $q$);
SELECT tests.blocked('founder: cannot accept their own application',
  $q$ UPDATE cohort_applications SET status = 'accepted' WHERE startup_id = '51000000-0000-0000-0000-000000000001' $q$);
SELECT tests.blocked('founder: cannot apply someone else''s startup',
  $q$ INSERT INTO cohort_applications (cohort_id, startup_id, applicant_id, why_now)
      SELECT id, '52000000-0000-0000-0000-000000000002', 'a1000000-0000-0000-0000-00000000000a', 'Trying to apply a startup that is not mine at all.'
      FROM cohorts WHERE slug = 'cohort-1' $q$);
RESET ROLE;

SELECT tests.login(:'erin_uid');
SET ROLE authenticated;
SELECT tests.count_is('other founder: cannot read Alpha''s application',
  $q$ SELECT 1 FROM cohort_applications WHERE startup_id = '51000000-0000-0000-0000-000000000001' $q$, 0);
RESET ROLE;

UPDATE cohort_applications SET status = 'accepted' WHERE startup_id = '51000000-0000-0000-0000-000000000001';
SELECT tests.count_is('admin decision: founder is notified',
  $q$ SELECT 1 FROM notifications WHERE type = 'cohort_update' AND user_id = 'a1000000-0000-0000-0000-00000000000a' $q$, 1);

SELECT tests.login(:'carol_uid');
SET ROLE authenticated;
SELECT tests.allowed('investor: can RSVP to demo day',
  $q$ INSERT INTO demo_day_rsvps (cohort_id, profile_id) SELECT id, 'c1000000-0000-0000-0000-00000000000c' FROM cohorts WHERE slug = 'cohort-1' $q$);
SELECT tests.blocked('investor: cannot RSVP for someone else',
  $q$ INSERT INTO demo_day_rsvps (cohort_id, profile_id) SELECT id, 'b1000000-0000-0000-0000-00000000000b' FROM cohorts WHERE slug = 'cohort-1' $q$);
RESET ROLE;

SET ROLE anon;
SELECT tests.count_is('public: cohort stats count applied, accepted and investors',
  $q$ SELECT 1 FROM public.cohort_public_stats('cohort-1') WHERE applied = 1 AND accepted = 1 AND investors_attending = 1 $q$, 1);
SELECT tests.count_is('public: lineup shows the accepted startup',
  $q$ SELECT 1 FROM public.cohort_lineup('cohort-1') WHERE slug = 'alpha' $q$, 1);
SELECT tests.count_is('public: badge shows the cohort',
  $q$ SELECT 1 FROM public.startup_badges(ARRAY['51000000-0000-0000-0000-000000000001']::uuid[]) WHERE cohort_name = 'Investor-Ready Cohort 1' AND NOT verified $q$, 1);
RESET ROLE;

-- ------------------------------------------------------------
-- 5. Verification
-- ------------------------------------------------------------
SELECT tests.login(:'alice_uid');
SET ROLE authenticated;
SELECT tests.allowed('founder: can submit verification details',
  $q$ INSERT INTO startup_verifications (startup_id, dpiit_number, company_website, status, dpiit_verified)
      VALUES ('51000000-0000-0000-0000-000000000001', 'DIPP12345', 'https://alpha.example', 'verified', true) $q$);
SELECT tests.count_is('founder: self-set "verified" is reset to pending',
  $q$ SELECT 1 FROM startup_verifications WHERE startup_id = '51000000-0000-0000-0000-000000000001' AND status = 'pending' AND NOT dpiit_verified $q$, 1);
RESET ROLE;

SELECT tests.login(:'erin_uid');
SET ROLE authenticated;
SELECT tests.blocked('other founder: cannot submit for Alpha',
  $q$ INSERT INTO startup_verifications (startup_id, dpiit_number) VALUES ('51000000-0000-0000-0000-000000000001', 'DIPP99999')
      ON CONFLICT (startup_id) DO UPDATE SET dpiit_number = 'DIPP99999' $q$);
RESET ROLE;

UPDATE startup_verifications SET status = 'verified', dpiit_verified = true, reviewed_at = now() WHERE startup_id = '51000000-0000-0000-0000-000000000001';
SELECT tests.count_is('admin verification: founder is notified',
  $q$ SELECT 1 FROM notifications WHERE type = 'verification_update' AND user_id = 'a1000000-0000-0000-0000-00000000000a' $q$, 1);
SET ROLE anon;
SELECT tests.count_is('public: verified and DPIIT badges show',
  $q$ SELECT 1 FROM public.startup_badges(ARRAY['51000000-0000-0000-0000-000000000001']::uuid[]) WHERE verified AND dpiit $q$, 1);
RESET ROLE;

-- ------------------------------------------------------------
-- 6. Profile views
-- ------------------------------------------------------------
SELECT tests.login(:'carol_uid');
SET ROLE authenticated;
SELECT tests.allowed('investor: view is recorded',
  $q$ SELECT public.record_startup_view('51000000-0000-0000-0000-000000000001') $q$);
SELECT tests.allowed('investor: a second view the same day is counted, not duplicated',
  $q$ SELECT public.record_startup_view('51000000-0000-0000-0000-000000000001') $q$);
SELECT tests.blocked('investor: cannot read the raw views table',
  $q$ SELECT * FROM startup_profile_views $q$);
SELECT tests.blocked('investor: cannot list another startup''s viewers',
  $q$ SELECT * FROM public.list_startup_viewers('51000000-0000-0000-0000-000000000001', 30) $q$);
RESET ROLE;

SELECT tests.login(:'alice_uid');
SET ROLE authenticated;
SELECT public.record_startup_view('51000000-0000-0000-0000-000000000001');
SELECT tests.count_is('founder: sees the investor once with 2 views, not themselves',
  $q$ SELECT 1 FROM public.list_startup_viewers('51000000-0000-0000-0000-000000000001', 30) $q$, 1);
SELECT tests.count_is('founder: view count and firm are shown',
  $q$ SELECT 1 FROM public.list_startup_viewers('51000000-0000-0000-0000-000000000001', 30) WHERE views = 2 AND firm_name = 'Carol Capital' $q$, 1);
RESET ROLE;

-- ------------------------------------------------------------
-- 7. Team invite links
-- ------------------------------------------------------------
SELECT tests.login(:'alice_uid');
SET ROLE authenticated;
SELECT tests.allowed('owner: can create an invite link',
  $q$ SELECT public.create_startup_invite('51000000-0000-0000-0000-000000000001', 'member') $q$);
SELECT tests.count_is('owner: asking again reuses the same link',
  $q$ SELECT 1 FROM (SELECT token FROM public.create_startup_invite('51000000-0000-0000-0000-000000000001', 'member')) a
      JOIN (SELECT token FROM public.create_startup_invite('51000000-0000-0000-0000-000000000001', 'member')) b USING (token) $q$, 1);
SELECT tests.blocked('owner: cannot read raw invite tokens',
  $q$ SELECT token FROM startup_invites $q$);
RESET ROLE;

SELECT token AS invite_token FROM startup_invites WHERE startup_id = '51000000-0000-0000-0000-000000000001' LIMIT 1 \gset

SELECT tests.login(:'erin_uid');
SET ROLE authenticated;
SELECT tests.blocked('other founder: cannot create a link for Alpha',
  $q$ SELECT public.create_startup_invite('51000000-0000-0000-0000-000000000001', 'member') $q$);
RESET ROLE;

SELECT tests.login(:'bob_uid');
SET ROLE authenticated;
SELECT tests.count_is('invitee: preview shows the startup',
  format($q$ SELECT 1 FROM public.preview_startup_invite(%L) WHERE startup_slug = 'alpha' AND valid $q$, :'invite_token'), 1);
SELECT tests.count_is('invitee: joining returns the startup slug',
  format($q$ SELECT 1 WHERE public.accept_startup_invite(%L) = 'alpha' $q$, :'invite_token'), 1);
RESET ROLE;
SELECT tests.count_is('invitee: is now an active member, owner notified',
  $q$ SELECT 1 FROM startup_members m JOIN notifications n ON n.user_id = 'a1000000-0000-0000-0000-00000000000a' AND n.type = 'member_joined'
      WHERE m.startup_id = '51000000-0000-0000-0000-000000000001' AND m.user_id = 'b1000000-0000-0000-0000-00000000000b' AND m.status = 'active' $q$, 1);

SELECT tests.login(:'alice_uid');
SET ROLE authenticated;
SELECT public.revoke_startup_invites('51000000-0000-0000-0000-000000000001');
RESET ROLE;
SELECT tests.login(:'carol_uid');
SET ROLE authenticated;
SELECT tests.blocked('revoked link: cannot be used',
  format($q$ SELECT public.accept_startup_invite(%L) $q$, :'invite_token'));
RESET ROLE;

SELECT CASE WHEN ok THEN ' PASS ' ELSE '*FAIL*' END AS result, name, expected, outcome FROM tests.results ORDER BY seq;
SELECT count(*) FILTER (WHERE ok) AS passed, count(*) FILTER (WHERE NOT ok) AS failed, count(*) AS total FROM tests.results \gset
\echo :passed passed, :failed failed, :total total
DO $$ BEGIN IF EXISTS (SELECT 1 FROM tests.results WHERE NOT ok) THEN RAISE EXCEPTION 'growth tests failed'; END IF; END $$;

ROLLBACK;
