-- =============================================================
-- AlloySphere Migration 00038: Email notifications
-- =============================================================
-- 1. notification_preferences: per-user email switches (one row per profile)
--    plus a secret unsubscribe token used by one-click unsubscribe links.
-- 2. email_log: one row per email attempt. Its unique dedupe_key stops the
--    same event from being emailed twice (duplicate triggers, webhook retries)
--    and throttles chatty events such as messages and likes.
-- 3. 'welcome' notification type and a trigger that creates it when a user
--    finishes onboarding, so the welcome email goes through the same pipeline.
--
-- Depends on 20261204000034_security_hardening.sql (auth_profile_id()).
-- Safe to re-run. Apply through the SQL Editor after a backup; do not use
-- `supabase db push` on production (see docs/security/RUNBOOK.md).

-- -------------------------------------------------------------
-- 1. Preferences
-- -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.notification_preferences (
  user_id               uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  email_enabled         boolean NOT NULL DEFAULT true,
  email_messages        boolean NOT NULL DEFAULT true,
  email_applications    boolean NOT NULL DEFAULT true,
  email_pitch_requests  boolean NOT NULL DEFAULT true,
  email_network         boolean NOT NULL DEFAULT true,
  email_workspace       boolean NOT NULL DEFAULT true,
  email_product_updates boolean NOT NULL DEFAULT true,
  unsubscribe_token     uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_notification_preferences_token
  ON public.notification_preferences(unsubscribe_token);

ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own notification preferences" ON public.notification_preferences;
CREATE POLICY "Users read own notification preferences"
  ON public.notification_preferences FOR SELECT TO authenticated
  USING (user_id = (SELECT public.auth_profile_id()));

DROP POLICY IF EXISTS "Users insert own notification preferences" ON public.notification_preferences;
CREATE POLICY "Users insert own notification preferences"
  ON public.notification_preferences FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT public.auth_profile_id()));

DROP POLICY IF EXISTS "Users update own notification preferences" ON public.notification_preferences;
CREATE POLICY "Users update own notification preferences"
  ON public.notification_preferences FOR UPDATE TO authenticated
  USING (user_id = (SELECT public.auth_profile_id()))
  WITH CHECK (user_id = (SELECT public.auth_profile_id()));

-- Clients may only touch the switches, never user_id or the unsubscribe token.
REVOKE ALL ON public.notification_preferences FROM anon, authenticated;
GRANT SELECT (user_id, email_enabled, email_messages, email_applications, email_pitch_requests,
              email_network, email_workspace, email_product_updates, updated_at)
  ON public.notification_preferences TO authenticated;
GRANT INSERT (user_id, email_enabled, email_messages, email_applications, email_pitch_requests,
              email_network, email_workspace, email_product_updates)
  ON public.notification_preferences TO authenticated;
GRANT UPDATE (email_enabled, email_messages, email_applications, email_pitch_requests,
              email_network, email_workspace, email_product_updates)
  ON public.notification_preferences TO authenticated;

CREATE OR REPLACE FUNCTION public.touch_notification_preferences()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notification_preferences_updated_at ON public.notification_preferences;
CREATE TRIGGER trg_notification_preferences_updated_at
  BEFORE UPDATE ON public.notification_preferences
  FOR EACH ROW EXECUTE FUNCTION public.touch_notification_preferences();

-- Every profile gets a row with everything on.
CREATE OR REPLACE FUNCTION public.create_default_notification_preferences()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  INSERT INTO public.notification_preferences (user_id)
  VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_notification_preferences ON public.profiles;
CREATE TRIGGER trg_profiles_notification_preferences
  AFTER INSERT ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.create_default_notification_preferences();

INSERT INTO public.notification_preferences (user_id)
SELECT id FROM public.profiles
ON CONFLICT (user_id) DO NOTHING;

-- -------------------------------------------------------------
-- 2. Email log (server only)
-- -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.email_log (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id             uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  notification_id     uuid REFERENCES public.notifications(id) ON DELETE SET NULL,
  kind                text NOT NULL,
  dedupe_key          text NOT NULL,
  status              text NOT NULL DEFAULT 'pending'
                        CHECK (status IN ('pending', 'sent', 'failed', 'skipped')),
  provider_message_id text,
  error               text,
  created_at          timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_email_log_dedupe ON public.email_log(dedupe_key);
CREATE INDEX IF NOT EXISTS idx_email_log_user_created ON public.email_log(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_email_log_notification ON public.email_log(notification_id);

ALTER TABLE public.email_log ENABLE ROW LEVEL SECURITY;
-- No policies: only the service role (server code) reads or writes it.
REVOKE ALL ON public.email_log FROM anon, authenticated;

-- -------------------------------------------------------------
-- 3. Welcome notification on onboarding completion
-- -------------------------------------------------------------
ALTER TYPE public.notification_type ADD VALUE IF NOT EXISTS 'welcome';

CREATE OR REPLACE FUNCTION public.notify_onboarding_complete()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_body text;
BEGIN
  IF NEW.onboarding_complete IS TRUE AND COALESCE(OLD.onboarding_complete, false) IS FALSE THEN
    -- Only once per profile, even if onboarding is reset and completed again.
    IF EXISTS (SELECT 1 FROM public.notifications WHERE user_id = NEW.id AND type::text = 'welcome') THEN
      RETURN NEW;
    END IF;

    v_body := CASE NEW.role::text
      WHEN 'founder'  THEN 'Your founder workspace is ready. Add your startup, post your first role and start talking to investors.'
      WHEN 'investor' THEN 'Your investor profile is ready. Discover startups, save the ones you like and request pitches.'
      WHEN 'talent'   THEN 'Your talent profile is ready. Explore open roles at early-stage startups and apply in one click.'
      ELSE 'Your account is ready. Explore startups, people and opportunities on AlloySphere.'
    END;

    PERFORM public.create_notification(
      NEW.id,
      'welcome',
      'Welcome to AlloySphere',
      v_body,
      jsonb_build_object('role', NEW.role::text, 'link', '/home')
    );
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_onboarding_welcome ON public.profiles;
CREATE TRIGGER trg_profiles_onboarding_welcome
  AFTER UPDATE OF onboarding_complete ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.notify_onboarding_complete();
