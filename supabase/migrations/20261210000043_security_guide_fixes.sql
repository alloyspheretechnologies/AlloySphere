-- =============================================================
-- 00043 Security guide follow-ups (Dec 2026)
--
-- 1. billing_webhook_events: remembers each Razorpay webhook event id so a
--    retried or replayed delivery is applied once.
-- 2. Trigger functions can no longer be called directly over the REST API
--    (/rest/v1/rpc/...). Triggers keep working: Postgres checks EXECUTE
--    only when a trigger is created, not when it fires.
-- 3. Storage: no SVG in the public logo bucket (SVG can carry scripts), and
--    the two older private buckets accept only document and image types.
--
-- Safe to run more than once. Run in the Supabase SQL Editor.
-- =============================================================

BEGIN;

-- -------------------------------------------------------------
-- 1. Razorpay webhook idempotency
-- -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.billing_webhook_events (
  event_id    text PRIMARY KEY CHECK (char_length(event_id) BETWEEN 1 AND 100),
  event       text NOT NULL CHECK (char_length(event) <= 100),
  received_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.billing_webhook_events IS
  'Razorpay webhook event ids already processed (x-razorpay-event-id). Service role only.';

-- Service role only: RLS on with no policies, and no table grants.
ALTER TABLE public.billing_webhook_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.billing_webhook_events FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.billing_webhook_events TO service_role;

CREATE INDEX IF NOT EXISTS billing_webhook_events_received_at_idx
  ON public.billing_webhook_events (received_at);

-- -------------------------------------------------------------
-- 2. Trigger functions are not API endpoints
-- -------------------------------------------------------------
DO $$
DECLARE
  f record;
BEGIN
  FOR f IN
    SELECT p.oid::regprocedure AS sig
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.prorettype = 'trigger'::regtype
  LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon, authenticated', f.sig);
  END LOOP;
END
$$;

-- -------------------------------------------------------------
-- 3. Storage bucket limits
-- -------------------------------------------------------------
UPDATE storage.buckets
SET allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp']
WHERE id = 'startup-logos';

UPDATE storage.buckets
SET allowed_mime_types = ARRAY[
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/plain',
  'text/csv',
  'image/png',
  'image/jpeg'
]
WHERE id IN ('documents', 'attachments');

COMMIT;

-- Check (should list no trigger functions and show the new MIME lists):
-- SELECT p.proname FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
--  WHERE n.nspname = 'public' AND p.prorettype = 'trigger'::regtype
--    AND (has_function_privilege('anon', p.oid, 'EXECUTE') OR has_function_privilege('authenticated', p.oid, 'EXECUTE'));
-- SELECT id, public, allowed_mime_types FROM storage.buckets ORDER BY id;
