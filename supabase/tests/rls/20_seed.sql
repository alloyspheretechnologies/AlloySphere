-- Seed data for RLS tests (run as postgres). Fixed UUIDs for readability.
-- Users
INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
  ('a0000000-0000-0000-0000-00000000000a', 'alice@example.test',   '{"full_name":"Alice Founder"}'),
  ('b0000000-0000-0000-0000-00000000000b', 'bob@example.test',     '{"full_name":"Bob Talent"}'),
  ('c0000000-0000-0000-0000-00000000000c', 'carol@example.test',   '{"full_name":"Carol Investor"}'),
  ('d0000000-0000-0000-0000-00000000000d', 'mallory@example.test', '{"full_name":"Mallory Attacker"}'),
  ('e0000000-0000-0000-0000-00000000000e', 'erin@example.test',    '{"full_name":"Erin Founder"}');

-- handle_new_user created the profiles; set roles/ids deterministically.
UPDATE profiles SET id = 'a1000000-0000-0000-0000-00000000000a', role = 'founder',  onboarding_complete = true WHERE user_id = 'a0000000-0000-0000-0000-00000000000a';
UPDATE profiles SET id = 'b1000000-0000-0000-0000-00000000000b', role = 'talent',   onboarding_complete = true WHERE user_id = 'b0000000-0000-0000-0000-00000000000b';
UPDATE profiles SET id = 'c1000000-0000-0000-0000-00000000000c', role = 'investor', onboarding_complete = true WHERE user_id = 'c0000000-0000-0000-0000-00000000000c';
UPDATE profiles SET id = 'd1000000-0000-0000-0000-00000000000d', role = 'talent',   onboarding_complete = true WHERE user_id = 'd0000000-0000-0000-0000-00000000000d';
UPDATE profiles SET id = 'e1000000-0000-0000-0000-00000000000e', role = 'founder',  onboarding_complete = true WHERE user_id = 'e0000000-0000-0000-0000-00000000000e';

-- Startups (triggers add the owner as member and create a workspace)
INSERT INTO startups (id, owner_id, name, slug, visibility, status) VALUES
  ('51000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-00000000000a', 'Alpha', 'alpha', 'public', 'active'),
  ('52000000-0000-0000-0000-000000000002', 'e1000000-0000-0000-0000-00000000000e', 'Echo',  'echo',  'public', 'active');

INSERT INTO opportunities (id, startup_id, title, status) VALUES
  ('01000000-0000-0000-0000-000000000001', '51000000-0000-0000-0000-000000000001', 'Engineer', 'open'),
  ('02000000-0000-0000-0000-000000000002', '52000000-0000-0000-0000-000000000002', 'Designer', 'open');

INSERT INTO applications (id, opportunity_id, applicant_id, startup_id, status, cover_letter) VALUES
  ('a9000000-0000-0000-0000-000000000001', '01000000-0000-0000-0000-000000000001', 'b1000000-0000-0000-0000-00000000000b', '51000000-0000-0000-0000-000000000001', 'applied', 'Bob private cover letter');

-- Private conversation between Alice and Carol
INSERT INTO conversations (id, type, created_by) VALUES ('c0a00000-0000-0000-0000-000000000001', 'direct', 'a1000000-0000-0000-0000-00000000000a');
INSERT INTO conversation_participants (conversation_id, user_id) VALUES
  ('c0a00000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-00000000000a'),
  ('c0a00000-0000-0000-0000-000000000001', 'c1000000-0000-0000-0000-00000000000c');
INSERT INTO messages (conversation_id, sender_id, content) VALUES
  ('c0a00000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-00000000000a', 'Confidential term sheet details');

INSERT INTO notifications (user_id, type, title) VALUES ('a1000000-0000-0000-0000-00000000000a', 'message', 'Seed notification');

INSERT INTO pitch_requests (id, investor_id, startup_id, founder_id, message) VALUES
  ('91000000-0000-0000-0000-000000000001', 'c1000000-0000-0000-0000-00000000000c', '51000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-00000000000a', 'Interested');

-- Data room for Alpha: Carol has investor access
INSERT INTO startup_documents (id, startup_id, uploaded_by, name, file_url, category, document_type) VALUES
  ('d0c00000-0000-0000-0000-000000000001', '51000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-00000000000a', 'Deck', 'x', 'investor_facing', 'pitch_deck'),
  ('d0c00000-0000-0000-0000-000000000002', '51000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-00000000000a', 'Cap table', 'y', 'internal', 'financials');
INSERT INTO data_room_access (startup_id, investor_id, granted_by) VALUES
  ('51000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-00000000000c', 'a0000000-0000-0000-0000-00000000000a');

-- Storage objects
INSERT INTO storage.objects (bucket_id, name, owner) VALUES
  ('profile_documents', 'b0000000-0000-0000-0000-00000000000b/resumes/bob.pdf', 'b0000000-0000-0000-0000-00000000000b'),
  ('startup_documents', 'a0000000-0000-0000-0000-00000000000a/pitch/alpha.pdf', 'a0000000-0000-0000-0000-00000000000a'),
  ('pitch-decks', '51000000-0000-0000-0000-000000000001/deck.pdf', 'a0000000-0000-0000-0000-00000000000a');

-- Mallory bookmarks Alpha (used to read pitch decks before the fix)
INSERT INTO saved_startups (user_id, startup_id) VALUES ('d1000000-0000-0000-0000-00000000000d', '51000000-0000-0000-0000-000000000001');
