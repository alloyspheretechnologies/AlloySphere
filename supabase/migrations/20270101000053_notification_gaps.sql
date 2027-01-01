-- =============================================================
-- AlloySphere Migration 00053: notification and reply-time gaps
-- =============================================================
-- 1. Liking, following or saving again after undoing it no longer tells the
--    founder again. One message per person and startup.
-- 2. A comment on your post tells you. The comment itself is not copied, so
--    deleting it leaves nothing behind.
-- 3. An investor whose data room request is declined is told.
-- 4. "Replies within" counts to the FIRST answer. It used reviewed_at, which
--    moves with every later step, so fast founders looked slow.
-- 5. The weekly investor email: once a week also for investors without saved
--    preferences (it went out daily), and sectors match the way the Discover
--    filter matches them.
-- Safe to run more than once.

BEGIN;

-- 1 -----------------------------------------------------------
-- Only the new guard differs from before in these three.
CREATE OR REPLACE FUNCTION public.already_told(p_user_id uuid, p_type text, p_startup_id uuid, p_person_key text, p_person_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM notifications n
    WHERE n.user_id = p_user_id AND n.type::text = p_type
      AND n.data->>'startup_id' = p_startup_id::text
      AND n.data->>p_person_key = p_person_id::text
  );
$$;

CREATE OR REPLACE FUNCTION public.trigger_startup_liked()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  s record;
  v_name text := (SELECT name FROM profiles WHERE id = NEW.user_id);
BEGIN
  SELECT owner_id, name, slug INTO s FROM startups WHERE id = NEW.startup_id;
  IF s.owner_id <> NEW.user_id
     AND NOT already_told(s.owner_id, 'startup_liked', NEW.startup_id, 'liker_id', NEW.user_id) THEN
    PERFORM create_notification(
      s.owner_id, 'startup_liked',
      v_name || ' liked ' || s.name,
      v_name || ' recently liked your startup profile.',
      jsonb_build_object('startup_id', NEW.startup_id, 'liker_id', NEW.user_id, 'link', '/startup/' || s.slug)
    );
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.trigger_startup_followed()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  s record;
  v_name text := (SELECT name FROM profiles WHERE id = NEW.user_id);
BEGIN
  SELECT owner_id, name, slug INTO s FROM startups WHERE id = NEW.startup_id;
  IF s.owner_id <> NEW.user_id
     AND NOT already_told(s.owner_id, 'startup_followed', NEW.startup_id, 'follower_id', NEW.user_id) THEN
    PERFORM create_notification(
      s.owner_id, 'startup_followed',
      v_name || ' followed ' || s.name,
      v_name || ' started following your startup. Keep them engaged with regular updates!',
      jsonb_build_object('startup_id', NEW.startup_id, 'follower_id', NEW.user_id, 'link', '/startup/' || s.slug)
    );
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.trigger_investor_saved_startup()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  s record;
  p record;
BEGIN
  SELECT name, role::text AS role INTO p FROM profiles WHERE id = NEW.user_id;
  IF p.role IS DISTINCT FROM 'investor' THEN
    RETURN NEW;
  END IF;
  SELECT owner_id, name, slug INTO s FROM startups WHERE id = NEW.startup_id;
  IF s.owner_id <> NEW.user_id
     AND NOT already_told(s.owner_id, 'investor_interest', NEW.startup_id, 'investor_id', NEW.user_id) THEN
    PERFORM create_notification(
      s.owner_id, 'investor_interest',
      'Investor saved ' || s.name,
      p.name || ' has saved your startup to their watchlist.',
      jsonb_build_object('startup_id', NEW.startup_id, 'investor_id', NEW.user_id, 'link', '/startup/' || s.slug)
    );
  END IF;
  RETURN NEW;
END;
$$;

-- 2 -----------------------------------------------------------
CREATE OR REPLACE FUNCTION public.notify_post_comment()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_author uuid;
  v_post text;
BEGIN
  SELECT author_id, content INTO v_author, v_post FROM posts WHERE id = NEW.post_id;
  IF v_author IS NOT NULL AND v_author <> NEW.author_id THEN
    PERFORM create_notification(
      v_author, 'comment',
      COALESCE((SELECT name FROM profiles WHERE id = NEW.author_id), 'Someone') || ' commented on your post',
      CASE WHEN btrim(COALESCE(v_post, '')) = '' THEN 'Open the community page to read it.'
           WHEN length(v_post) > 120 THEN 'Your post: ' || left(v_post, 117) || '...'
           ELSE 'Your post: ' || v_post END,
      jsonb_build_object('post_id', NEW.post_id, 'comment_id', NEW.id, 'link', '/feed')
    );
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_post_comment ON public.post_comments;
CREATE TRIGGER trg_notify_post_comment
  AFTER INSERT ON public.post_comments
  FOR EACH ROW EXECUTE FUNCTION public.notify_post_comment();

-- 3 -----------------------------------------------------------
CREATE OR REPLACE FUNCTION public.decline_data_room_request(p_request_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  r record;
BEGIN
  SELECT q.startup_id, q.investor_id, s.name, s.slug INTO r
  FROM data_room_requests q JOIN startups s ON s.id = q.startup_id WHERE q.id = p_request_id;
  IF r.startup_id IS NULL OR NOT public.is_startup_owner_or_creator(r.startup_id) THEN
    RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501';
  END IF;
  UPDATE data_room_requests
  SET status = 'declined', responded_by = public.auth_profile_id(), responded_at = now()
  WHERE id = p_request_id AND status = 'pending';
  IF FOUND THEN
    PERFORM create_notification(
      r.investor_id, 'pitch_request_responded',
      r.name || ' is not sharing its data room right now',
      'You can still follow the startup or message the founder.',
      -- pitch_request_id is the key that emails use to send each answer once.
      jsonb_build_object('pitch_request_id', p_request_id, 'startup_id', r.startup_id, 'status', 'declined', 'link', '/startup/' || r.slug)
    );
  END IF;
END;
$$;

-- 4 -----------------------------------------------------------
ALTER TABLE public.applications ADD COLUMN IF NOT EXISTS first_reply_at timestamptz;

UPDATE public.applications SET first_reply_at = COALESCE(reviewed_at, updated_at)
WHERE first_reply_at IS NULL AND status IN ('reviewing', 'interview', 'accepted', 'rejected');

CREATE OR REPLACE FUNCTION public.stamp_first_reply()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  -- Only this trigger sets it, so nobody can improve their own reply time.
  IF TG_OP = 'INSERT' THEN
    NEW.first_reply_at := NULL;
  ELSE
    NEW.first_reply_at := OLD.first_reply_at;
    IF OLD.first_reply_at IS NULL AND NEW.status IN ('reviewing', 'interview', 'accepted', 'rejected') THEN
      NEW.first_reply_at := now();
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_stamp_first_reply ON public.applications;
CREATE TRIGGER trg_stamp_first_reply
  BEFORE INSERT OR UPDATE ON public.applications
  FOR EACH ROW EXECUTE FUNCTION public.stamp_first_reply();

CREATE OR REPLACE FUNCTION public.startup_reply_stats(p_startup_ids uuid[])
RETURNS TABLE(startup_id uuid, decided integer, median_days numeric)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT a.startup_id,
         count(*)::integer,
         round((percentile_cont(0.5) WITHIN GROUP (
           ORDER BY EXTRACT(EPOCH FROM (a.first_reply_at - a.applied_at)) / 86400.0
         ))::numeric, 1)
  FROM applications a
  JOIN startups s ON s.id = a.startup_id AND s.visibility = 'public'
  WHERE a.startup_id = ANY (p_startup_ids[1:100])
    AND a.first_reply_at IS NOT NULL
  GROUP BY a.startup_id;
$$;

-- 5 -----------------------------------------------------------
-- Same rule as sameSector() on the Discover page.
CREATE OR REPLACE FUNCTION public.same_sector(a text, b text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path = public, pg_temp
AS $$
  SELECT COALESCE(a <> '' AND b <> '' AND (strpos(lower(a), lower(b)) > 0 OR strpos(lower(b), lower(a)) > 0), false);
$$;

CREATE OR REPLACE FUNCTION public.queue_investor_digests()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  r record;
  v_sent integer := 0;
  v_names text;
  v_count integer;
  v_since timestamptz;
BEGIN
  FOR r IN
    SELECT x.* FROM (
      SELECT p.id AS profile_id, ip.id AS ip_id,
             COALESCE(ip.preferred_industries, '{}') AS industries,
             COALESCE(ip.preferred_stages::text[], '{}') AS stages,
             -- Without an investor_profiles row, the last digest itself is the record.
             GREATEST(ip.last_digest_at, (
               SELECT max(n.created_at) FROM notifications n
               WHERE n.user_id = p.id AND n.type::text = 'investor_digest'
             )) AS last_at
      FROM profiles p
      LEFT JOIN investor_profiles ip ON ip.user_id = p.id
      WHERE p.role = 'investor'
    ) x
    WHERE x.last_at IS NULL OR x.last_at <= now() - interval '6 days 12 hours'
  LOOP
    v_since := GREATEST(COALESCE(r.last_at, now() - interval '7 days'), now() - interval '14 days');
    SELECT count(*), string_agg(x.name, ', ' ORDER BY x.fresh DESC)
      INTO v_count, v_names
    FROM (
      SELECT s.name, GREATEST(s.created_at, COALESCE(f.updated_at, s.created_at)) AS fresh
      FROM startups s
      LEFT JOIN startup_fundraising f ON f.startup_id = s.id
      WHERE s.status = 'active' AND s.visibility = 'public'
        AND (s.created_at >= v_since OR f.updated_at >= v_since)
        AND (cardinality(r.industries) = 0
             OR EXISTS (SELECT 1 FROM unnest(r.industries) AS i(name) WHERE same_sector(s.industry, i.name)))
        AND (cardinality(r.stages) = 0 OR s.stage::text = ANY (r.stages))
      ORDER BY fresh DESC
      LIMIT 6
    ) x;

    IF COALESCE(v_count, 0) > 0 THEN
      PERFORM create_notification(
        r.profile_id,
        'investor_digest',
        CASE WHEN v_count = 1 THEN '1 startup matching your thesis this week'
             ELSE v_count || ' startups matching your thesis this week' END,
        'New or updated on AlloySphere: ' || v_names || '. Open Discover to read their fundraising profiles and request data room access.',
        jsonb_build_object('count', v_count, 'week', to_char(now(), 'IYYY-IW'), 'link', '/discover?thesis=1')
      );
      v_sent := v_sent + 1;
    END IF;
    IF r.ip_id IS NOT NULL THEN
      UPDATE investor_profiles SET last_digest_at = now() WHERE id = r.ip_id;
    END IF;
  END LOOP;
  RETURN v_sent;
END;
$$;

REVOKE EXECUTE ON FUNCTION
  public.already_told(uuid, text, uuid, text, uuid), public.notify_post_comment(), public.stamp_first_reply(),
  public.same_sector(text, text), public.queue_investor_digests(),
  public.trigger_startup_liked(), public.trigger_startup_followed(), public.trigger_investor_saved_startup()
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.queue_investor_digests() TO service_role;

COMMIT;
