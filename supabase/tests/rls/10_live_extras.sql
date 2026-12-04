-- Objects that exist in the live database but were created outside the
-- tracked migrations (shape copied from the live schema, 2026-12-04).
CREATE TABLE IF NOT EXISTS public.waitlist (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE,
  role text NOT NULL CHECK (role IN ('founder', 'talent', 'investor')),
  status text DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  notes text,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE public.waitlist ENABLE ROW LEVEL SECURITY;

-- Live definition of application_pipeline_view (repo migrations 00015/00019
-- reference a.created_at, which does not exist, so they fail on replay).
CREATE OR REPLACE VIEW public.application_pipeline_view AS
SELECT a.id, a.status, a.cover_letter, a.applied_at, a.reviewed_at,
       o.title AS opportunity_title, o.commitment, o.location,
       s.name AS startup_name, s.logo_url AS startup_logo, s.slug AS startup_slug,
       p.name AS applicant_name, p.avatar_url AS applicant_avatar,
       p.headline AS applicant_headline, p.skills AS applicant_skills
FROM applications a
JOIN opportunities o ON o.id = a.opportunity_id
JOIN startups s ON s.id = a.startup_id
JOIN profiles p ON p.id = a.applicant_id;
GRANT ALL ON public.application_pipeline_view TO anon, authenticated;
