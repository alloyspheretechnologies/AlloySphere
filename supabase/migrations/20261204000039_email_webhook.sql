-- =============================================================
-- AlloySphere Migration 00039: Email webhook
-- =============================================================
-- Replaces the manual "Database Webhook" step: every new notification is
-- POSTed (via pg_net) to /api/webhooks/notifications, which decides whether
-- to email it. The bearer secret is read from Supabase Vault, secret name
-- 'email_webhook_secret' (same value as WEBHOOK_SECRET in Vercel). Without
-- that secret the trigger does nothing. Store it once in the SQL Editor:
--   select vault.create_secret('<WEBHOOK_SECRET>', 'email_webhook_secret');
-- Safe to re-run.
-- =============================================================
CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;

CREATE OR REPLACE FUNCTION public.notify_email_webhook()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions, pg_temp AS $$
DECLARE v_secret text;
BEGIN
  SELECT decrypted_secret INTO v_secret FROM vault.decrypted_secrets WHERE name = 'email_webhook_secret' LIMIT 1;
  IF v_secret IS NULL THEN RETURN NEW; END IF;
  PERFORM net.http_post(
    url := 'https://alloysphere.online/api/webhooks/notifications',
    body := jsonb_build_object('type', 'INSERT', 'table', 'notifications', 'schema', 'public', 'record', to_jsonb(NEW), 'old_record', NULL),
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || v_secret),
    timeout_milliseconds := 5000
  );
  RETURN NEW;
EXCEPTION WHEN others THEN
  -- Never block the in-app notification because email could not be queued.
  RAISE WARNING 'email webhook not queued: %', SQLERRM;
  RETURN NEW;
END; $$;
REVOKE ALL ON FUNCTION public.notify_email_webhook() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS trg_notifications_email_webhook ON public.notifications;
CREATE TRIGGER trg_notifications_email_webhook AFTER INSERT ON public.notifications
  FOR EACH ROW EXECUTE FUNCTION public.notify_email_webhook();
