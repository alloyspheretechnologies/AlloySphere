-- =============================================================
-- AlloySphere Migration 00033: Public SEO Visibility & RLS
-- =============================================================
-- Adds explicit opt-in public visibility for talent profiles and
-- read-only anonymous access for strictly public active startups,
-- open opportunities, and public startup updates.
-- Private data (messages, workspaces, documents, investor profiles,
-- applications, pitch requests) remains strictly protected.
-- =============================================================

-- 1. Explicit public opt-in flag on profiles (default false)
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS is_public boolean NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS idx_profiles_public_talent
  ON public.profiles (role, onboarding_complete, is_public)
  WHERE role = 'talent' AND onboarding_complete = true AND is_public = true;

-- 2. Allow anonymous read access ONLY to active public startups
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'startups' AND policyname = 'startups_anon_select_public'
  ) THEN
    CREATE POLICY "startups_anon_select_public"
      ON public.startups FOR SELECT
      TO anon
      USING (visibility = 'public' AND status = 'active');
  END IF;
END $$;

-- 3. Allow anonymous read access ONLY to open opportunities of active public startups
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'opportunities' AND policyname = 'opportunities_anon_select_open'
  ) THEN
    CREATE POLICY "opportunities_anon_select_open"
      ON public.opportunities FOR SELECT
      TO anon
      USING (
        status = 'open'
        AND EXISTS (
          SELECT 1 FROM public.startups s
          WHERE s.id = startup_id
            AND s.visibility = 'public'
            AND s.status = 'active'
        )
      );
  END IF;
END $$;

-- 4. Allow anonymous read access ONLY to startup_updates of active public startups
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'startup_updates' AND policyname = 'startup_updates_anon_select_public'
  ) THEN
    CREATE POLICY "startup_updates_anon_select_public"
      ON public.startup_updates FOR SELECT
      TO anon
      USING (
        EXISTS (
          SELECT 1 FROM public.startups s
          WHERE s.id = startup_id
            AND s.visibility = 'public'
            AND s.status = 'active'
        )
      );
  END IF;
END $$;
