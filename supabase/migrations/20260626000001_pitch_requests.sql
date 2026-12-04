-- =============================================================
-- AlloySphere Migration: Investor pitch requests
-- =============================================================
-- This file previously contained only the text "npx supabase db push" (the
-- original DDL was lost). It has been reconstructed from the live database
-- schema (inspected 2026-12-04) so fresh environments match production.
-- Idempotent so it is safe on databases where the table already exists.
-- =============================================================

ALTER TYPE notification_type ADD VALUE IF NOT EXISTS 'pitch_request_received';
ALTER TYPE notification_type ADD VALUE IF NOT EXISTS 'pitch_request_responded';

CREATE TABLE IF NOT EXISTS public.pitch_requests (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  investor_id   uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  startup_id    uuid NOT NULL REFERENCES public.startups(id) ON DELETE CASCADE,
  founder_id    uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status        text DEFAULT 'pending' CHECK (status IN ('pending', 'viewed', 'accepted', 'declined', 'expired')),
  message       text,
  response      text,
  created_at    timestamptz DEFAULT now(),
  responded_at  timestamptz,
  UNIQUE (investor_id, startup_id)
);

ALTER TABLE public.pitch_requests ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'pitch_requests' AND policyname = 'pitch_requests_select') THEN
    CREATE POLICY "pitch_requests_select" ON public.pitch_requests FOR SELECT TO authenticated
      USING (investor_id = auth_profile_id() OR founder_id = auth_profile_id() OR is_admin());
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'pitch_requests' AND policyname = 'pitch_requests_insert') THEN
    CREATE POLICY "pitch_requests_insert" ON public.pitch_requests FOR INSERT TO authenticated
      WITH CHECK (investor_id = auth_profile_id());
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'pitch_requests' AND policyname = 'pitch_requests_update') THEN
    CREATE POLICY "pitch_requests_update" ON public.pitch_requests FOR UPDATE TO authenticated
      USING (founder_id = auth_profile_id());
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'pitch_requests' AND policyname = 'pitch_requests_delete') THEN
    CREATE POLICY "pitch_requests_delete" ON public.pitch_requests FOR DELETE TO authenticated
      USING (investor_id = auth_profile_id());
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.notify_pitch_request()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_investor_name text;
  v_startup_name  text;
BEGIN
  SELECT name INTO v_investor_name FROM profiles WHERE id = NEW.investor_id;
  SELECT name INTO v_startup_name  FROM startups WHERE id = NEW.startup_id;

  PERFORM create_notification(
    NEW.founder_id,
    'pitch_request_received',
    v_investor_name || ' wants to hear your pitch',
    'An investor is interested in ' || v_startup_name || '. Review their request and respond.',
    jsonb_build_object(
      'pitch_request_id', NEW.id,
      'investor_id', NEW.investor_id,
      'startup_id', NEW.startup_id,
      'link', '/pitch-requests'
    )
  );

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_pitch_request_notify ON public.pitch_requests;
CREATE TRIGGER trg_pitch_request_notify
  AFTER INSERT ON public.pitch_requests
  FOR EACH ROW EXECUTE FUNCTION public.notify_pitch_request();
