-- =============================================================
-- 20270101000054 AI edits
--
-- A connected AI can now draft changes to what is already there, not only new
-- things: a person's own profile, the startup page, posted updates and posted
-- roles. As before, it only saves a draft in ai_actions. The person sees the
-- old and new text side by side, and approve_ai_action() carries it out with
-- that person's own permissions.
--
--   1. ai_actions accepts six new kinds and a bigger payload (old + new text)
--   2. startup_updates can be edited by the startup's owner and admins
--   3. approve_ai_action(): the same as in 00044, plus the new kinds
--
-- Not reachable from here: account deletion, usernames, photos and logos, who
-- can see a page, team roles, fundraising details, documents and billing.
--
-- Safe to re-run. Apply in the Supabase SQL Editor (not `db push`), after
-- 20270101000053 and BEFORE deploying the code that uses it. The old code
-- keeps working with it.
-- =============================================================

-- -------------------------------------------------------------
-- 1. New kinds of draft
-- -------------------------------------------------------------
ALTER TABLE public.ai_actions DROP CONSTRAINT IF EXISTS ai_actions_kind_check;
ALTER TABLE public.ai_actions ADD CONSTRAINT ai_actions_kind_check CHECK (kind IN (
  'startup_update', 'job_post', 'application_decision', 'investor_pitch', 'job_application',
  'profile_edit', 'startup_edit', 'update_edit', 'update_delete', 'role_edit', 'role_delete'));
ALTER TABLE public.ai_actions DROP CONSTRAINT IF EXISTS ai_actions_payload_check;
ALTER TABLE public.ai_actions ADD CONSTRAINT ai_actions_payload_check
  CHECK (jsonb_typeof(payload) = 'object' AND pg_column_size(payload) < 131072);

-- -------------------------------------------------------------
-- 2. Editing a posted update. Until now it could only be deleted.
-- -------------------------------------------------------------
REVOKE UPDATE ON public.startup_updates FROM PUBLIC, anon, authenticated;
GRANT UPDATE (title, content, update_type) ON public.startup_updates TO authenticated;
DROP POLICY IF EXISTS "startup_updates_update" ON public.startup_updates;
CREATE POLICY "startup_updates_update" ON public.startup_updates FOR UPDATE TO authenticated
  USING (public.is_startup_admin(startup_id))
  WITH CHECK (public.is_startup_admin(startup_id));

-- -------------------------------------------------------------
-- 3. Carrying out a draft
-- -------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.approve_ai_action(p_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_me     uuid := public.auth_profile_id();
  a        ai_actions%ROWTYPE;
  p        jsonb;
  v_id     uuid;
  v_result jsonb;
  -- Edits and removals (00054)
  c        jsonb;
  v_row    jsonb;
  v_post   uuid;
  v_count  integer;
BEGIN
  IF v_me IS NULL THEN
    RAISE EXCEPTION 'Please sign in' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO a FROM ai_actions WHERE id = p_id AND profile_id = v_me FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Draft not found' USING ERRCODE = 'P0002';
  END IF;
  IF a.status <> 'pending' THEN
    RAISE EXCEPTION 'This draft was already %', a.status USING ERRCODE = 'P0001';
  END IF;
  IF a.expires_at <= now() THEN
    RAISE EXCEPTION 'This draft has expired. Ask your AI for a fresh one.' USING ERRCODE = 'P0001';
  END IF;
  p := a.payload;

  IF a.kind = 'startup_update' THEN
    INSERT INTO startup_updates (startup_id, author_id, title, content, update_type)
    VALUES (a.startup_id, v_me, p->>'title', p->>'content', COALESCE(p->>'update_type', 'general_update'))
    RETURNING id INTO v_id;
    v_result := jsonb_build_object('startup_update_id', v_id);
    IF COALESCE((p->>'share_to_feed')::boolean, true) THEN
      INSERT INTO posts (author_id, startup_id, type, content)
      VALUES (v_me, a.startup_id, COALESCE(p->>'update_type', 'general_update')::post_type,
              (p->>'title') || E'\n\n' || (p->>'content'))
      RETURNING id INTO v_id;
      v_result := v_result || jsonb_build_object('post_id', v_id);
    END IF;

  ELSIF a.kind = 'job_post' THEN
    INSERT INTO opportunities (
      startup_id, title, description, required_skills, commitment, location, experience_level, equity_range,
      salary_min, salary_max, salary_currency, salary_period, pay_unpaid, status
    ) VALUES (
      a.startup_id, p->>'title', p->>'description',
      ARRAY(SELECT jsonb_array_elements_text(COALESCE(p->'required_skills', '[]'::jsonb))),
      (p->>'commitment')::opportunity_type, COALESCE(NULLIF(p->>'location', ''), 'Remote'),
      NULLIF(p->>'experience_level', ''), NULLIF(p->>'equity_range', ''),
      (p->>'salary_min')::integer, (p->>'salary_max')::integer, 'INR',
      COALESCE(p->>'salary_period', 'year'), COALESCE((p->>'unpaid')::boolean, false), 'open'
    ) RETURNING id INTO v_id;
    v_result := jsonb_build_object('opportunity_id', v_id);

  ELSIF a.kind = 'application_decision' THEN
    UPDATE applications
    SET status = (p->>'status')::application_status,
        reviewed_at = now(),
        founder_note = COALESCE(NULLIF(p->>'note', ''), founder_note),
        founder_note_at = CASE WHEN NULLIF(p->>'note', '') IS NULL THEN founder_note_at ELSE now() END
    WHERE id = (p->>'application_id')::uuid
      AND startup_id = a.startup_id
      AND status NOT IN ('withdrawn', 'accepted', 'rejected')
      AND p->>'status' IN ('reviewing', 'interview', 'accepted', 'rejected')
    RETURNING id INTO v_id;
    IF v_id IS NULL THEN
      RAISE EXCEPTION 'This application was withdrawn or already decided' USING ERRCODE = 'P0001';
    END IF;
    v_result := jsonb_build_object('application_id', v_id);

  ELSIF a.kind = 'investor_pitch' THEN
    INSERT INTO pitch_requests (startup_id, founder_id, investor_id, message, initiated_by)
    VALUES (a.startup_id, v_me, (p->>'investor_id')::uuid, p->>'message', 'founder')
    RETURNING id INTO v_id;
    IF COALESCE((p->>'share_data_room')::boolean, false) THEN
      PERFORM grant_data_room_access(a.startup_id, (p->>'investor_id')::uuid, 30);
    END IF;
    v_result := jsonb_build_object('pitch_request_id', v_id);

  ELSIF a.kind = 'job_application' THEN
    INSERT INTO applications (opportunity_id, applicant_id, startup_id, cover_letter, metadata)
    SELECT o.id, v_me, o.startup_id, p->>'note',
           jsonb_build_object('source', 'ai_draft', 'match_score', p->'match_score')
    FROM opportunities o
    WHERE o.id = (p->>'opportunity_id')::uuid AND o.status = 'open'
    RETURNING id INTO v_id;
    IF v_id IS NULL THEN
      RAISE EXCEPTION 'This role is no longer open' USING ERRCODE = 'P0001';
    END IF;
    v_result := jsonb_build_object('application_id', v_id);

  ELSIF a.kind IN ('profile_edit', 'startup_edit', 'update_edit', 'update_delete', 'role_edit', 'role_delete') THEN
    -- {changes: {field: new value}, before: {field: value when the draft was made}}
    c := COALESCE(p->'changes', '{}'::jsonb);

    -- 1. What is there now, as far as this person may change it.
    IF a.kind = 'profile_edit' THEN
      PERFORM 1 FROM profiles WHERE id = v_me FOR UPDATE;
      SELECT COALESCE((SELECT to_jsonb(ip) FROM investor_profiles ip WHERE ip.user_id = pr.id), '{}'::jsonb) || to_jsonb(pr)
        INTO v_row FROM profiles pr WHERE pr.id = v_me;
    ELSIF a.kind = 'startup_edit' THEN
      SELECT to_jsonb(s) INTO v_row FROM startups s WHERE s.id = a.startup_id AND is_startup_admin(s.id) FOR UPDATE;
    ELSIF a.kind IN ('update_edit', 'update_delete') THEN
      SELECT to_jsonb(u) INTO v_row FROM startup_updates u
      WHERE u.id = (p->>'update_id')::uuid AND u.startup_id = a.startup_id AND is_startup_admin(u.startup_id) FOR UPDATE;
    ELSE
      SELECT to_jsonb(o) INTO v_row FROM opportunities o
      WHERE o.id = (p->>'role_id')::uuid AND o.startup_id = a.startup_id AND is_startup_admin(o.startup_id) FOR UPDATE;
    END IF;
    IF v_row IS NULL THEN
      RAISE EXCEPTION 'This was already removed, or you can no longer change it' USING ERRCODE = 'P0001';
    END IF;

    -- 2. The person approved "this old text becomes this new text". If the old
    --    text is no longer what is there, that is not what they approved.
    IF EXISTS (
      SELECT 1 FROM jsonb_object_keys(CASE WHEN p ? 'changes' THEN c ELSE COALESCE(p->'before', '{}'::jsonb) END) k
      WHERE (p->'before'->k) IS DISTINCT FROM COALESCE(v_row->k, 'null'::jsonb)
    ) THEN
      RAISE EXCEPTION 'This was changed after the draft was made. Ask your AI for a fresh draft.' USING ERRCODE = 'P0001';
    END IF;

    -- 3. Carry it out. Only the columns named here can ever change.
    IF a.kind = 'profile_edit' THEN
      UPDATE profiles SET
        name          = CASE WHEN c ? 'name' THEN c->>'name' ELSE name END,
        headline      = CASE WHEN c ? 'headline' THEN c->>'headline' ELSE headline END,
        bio           = CASE WHEN c ? 'bio' THEN c->>'bio' ELSE bio END,
        location      = CASE WHEN c ? 'location' THEN c->>'location' ELSE location END,
        skills        = CASE WHEN c ? 'skills' THEN ARRAY(SELECT jsonb_array_elements_text(c->'skills')) ELSE skills END,
        linkedin_url  = CASE WHEN c ? 'linkedin_url' THEN c->>'linkedin_url' ELSE linkedin_url END,
        github_url    = CASE WHEN c ? 'github_url' THEN c->>'github_url' ELSE github_url END,
        portfolio_url = CASE WHEN c ? 'portfolio_url' THEN c->>'portfolio_url' ELSE portfolio_url END
      WHERE id = v_me;
      IF c ?| ARRAY['firm_name', 'investment_thesis', 'website', 'preferred_stages', 'preferred_industries', 'check_size_min', 'check_size_max'] THEN
        IF v_row->>'role' <> 'investor' THEN
          RAISE EXCEPTION 'Only investors have these details' USING ERRCODE = 'P0001';
        END IF;
        INSERT INTO investor_profiles (user_id) VALUES (v_me) ON CONFLICT (user_id) DO NOTHING;
        UPDATE investor_profiles SET
          firm_name            = CASE WHEN c ? 'firm_name' THEN c->>'firm_name' ELSE firm_name END,
          investment_thesis    = CASE WHEN c ? 'investment_thesis' THEN c->>'investment_thesis' ELSE investment_thesis END,
          website              = CASE WHEN c ? 'website' THEN c->>'website' ELSE website END,
          check_size_min       = CASE WHEN c ? 'check_size_min' THEN (c->>'check_size_min')::numeric ELSE check_size_min END,
          check_size_max       = CASE WHEN c ? 'check_size_max' THEN (c->>'check_size_max')::numeric ELSE check_size_max END,
          preferred_stages     = CASE WHEN c ? 'preferred_stages' THEN ARRAY(SELECT jsonb_array_elements_text(c->'preferred_stages')::startup_stage) ELSE preferred_stages END,
          preferred_industries = CASE WHEN c ? 'preferred_industries' THEN ARRAY(SELECT jsonb_array_elements_text(c->'preferred_industries')) ELSE preferred_industries END
        WHERE user_id = v_me;
      END IF;
      v_result := jsonb_build_object('profile_id', v_me);

    ELSIF a.kind = 'startup_edit' THEN
      UPDATE startups SET
        name        = CASE WHEN c ? 'name' THEN c->>'name' ELSE name END,
        description = CASE WHEN c ? 'description' THEN c->>'description' ELSE description END,
        industry    = CASE WHEN c ? 'industry' THEN c->>'industry' ELSE industry END,
        stage       = CASE WHEN c ? 'stage' THEN (c->>'stage')::startup_stage ELSE stage END,
        website     = CASE WHEN c ? 'website' THEN c->>'website' ELSE website END
      WHERE id = a.startup_id;
      v_result := jsonb_build_object('startup_id', a.startup_id);

    ELSIF a.kind IN ('update_edit', 'update_delete') THEN
      -- The person's own community post with the same text, if there is one.
      -- Same rule as isSameUpdate() in lib/startup/public-update.ts.
      SELECT po.id INTO v_post FROM posts po
      WHERE po.startup_id = a.startup_id AND po.author_id = v_me
        AND regexp_replace(po.content, '\s', '', 'g') IN (
          regexp_replace((v_row->>'title') || COALESCE(v_row->>'content', ''), '\s', '', 'g'),
          NULLIF(regexp_replace(COALESCE(v_row->>'content', ''), '\s', '', 'g'), ''))
      ORDER BY abs(extract(epoch FROM po.created_at - (v_row->>'created_at')::timestamptz))
      LIMIT 1;
      v_result := jsonb_build_object('startup_update_id', v_row->>'id');

      IF a.kind = 'update_edit' THEN
        UPDATE startup_updates SET
          title       = CASE WHEN c ? 'title' THEN c->>'title' ELSE title END,
          content     = CASE WHEN c ? 'content' THEN c->>'content' ELSE content END,
          update_type = CASE WHEN c ? 'update_type' THEN c->>'update_type' ELSE update_type END
        WHERE id = (v_row->>'id')::uuid;
        IF v_post IS NOT NULL THEN
          UPDATE posts po SET
            content = u.title || COALESCE(E'\n\n' || u.content, ''),
            type    = CASE WHEN c ? 'update_type' THEN (c->>'update_type')::post_type ELSE po.type END
          FROM startup_updates u WHERE u.id = (v_row->>'id')::uuid AND po.id = v_post;
          v_result := v_result || jsonb_build_object('post_id', v_post);
        END IF;
      ELSE
        DELETE FROM startup_updates WHERE id = (v_row->>'id')::uuid;
        IF v_post IS NOT NULL AND COALESCE((p->>'also_remove_post')::boolean, false) THEN
          -- The files are returned so the server can remove them from storage.
          DELETE FROM posts WHERE id = v_post
          RETURNING jsonb_build_object('post_id', id, 'media_urls', to_jsonb(media_urls), 'attachments', to_jsonb(attachments)) INTO v_row;
          v_result := v_result || jsonb_build_object('removed_post', v_row);
        END IF;
      END IF;

    ELSIF a.kind = 'role_edit' THEN
      UPDATE opportunities SET
        title            = CASE WHEN c ? 'title' THEN c->>'title' ELSE title END,
        description      = CASE WHEN c ? 'description' THEN c->>'description' ELSE description END,
        commitment       = CASE WHEN c ? 'commitment' THEN (c->>'commitment')::opportunity_type ELSE commitment END,
        required_skills  = CASE WHEN c ? 'required_skills' THEN ARRAY(SELECT jsonb_array_elements_text(c->'required_skills')) ELSE required_skills END,
        location         = CASE WHEN c ? 'location' THEN COALESCE(c->>'location', 'Remote') ELSE location END,
        experience_level = CASE WHEN c ? 'experience_level' THEN c->>'experience_level' ELSE experience_level END,
        equity_range     = CASE WHEN c ? 'equity_range' THEN c->>'equity_range' ELSE equity_range END,
        salary_min       = CASE WHEN c ? 'salary_min' THEN (c->>'salary_min')::integer ELSE salary_min END,
        salary_max       = CASE WHEN c ? 'salary_max' THEN (c->>'salary_max')::integer ELSE salary_max END,
        salary_period    = CASE WHEN c ? 'salary_period' THEN c->>'salary_period' ELSE salary_period END,
        pay_unpaid       = CASE WHEN c ? 'pay_unpaid' THEN (c->>'pay_unpaid')::boolean ELSE pay_unpaid END,
        status           = CASE WHEN c ? 'status' THEN c->>'status' ELSE status END
      WHERE id = (v_row->>'id')::uuid;
      -- The same honesty rule as for new roles, but only when pay is what changed.
      IF c ?| ARRAY['salary_min', 'salary_max', 'salary_period', 'pay_unpaid', 'commitment'] THEN
        UPDATE opportunities SET salary_currency = COALESCE(salary_currency, 'INR'), salary_period = COALESCE(salary_period, 'year')
        WHERE id = (v_row->>'id')::uuid AND (salary_min IS NOT NULL OR salary_max IS NOT NULL);
        IF EXISTS (SELECT 1 FROM opportunities o WHERE o.id = (v_row->>'id')::uuid
                   AND o.salary_min IS NULL AND o.salary_max IS NULL AND NOT o.pay_unpaid AND o.commitment <> 'equity_only') THEN
          RAISE EXCEPTION 'Add a pay range, or mark the role as unpaid or equity only' USING ERRCODE = 'P0001';
        END IF;
        IF EXISTS (SELECT 1 FROM opportunities o WHERE o.id = (v_row->>'id')::uuid
                   AND (o.salary_min IS NOT NULL OR o.salary_max IS NOT NULL) AND o.pay_unpaid) THEN
          RAISE EXCEPTION 'A role can''t be unpaid and have a pay range' USING ERRCODE = 'P0001';
        END IF;
      END IF;
      v_result := jsonb_build_object('opportunity_id', v_row->>'id');

    ELSE
      -- Deleting a role deletes its applications, so the number the person saw must still hold.
      SELECT count(*) INTO v_count FROM applications WHERE opportunity_id = (v_row->>'id')::uuid;
      IF v_count > COALESCE((p->>'applications')::integer, 0) THEN
        RAISE EXCEPTION 'More people applied after this draft was made. Look at them first, then ask your AI for a fresh draft.' USING ERRCODE = 'P0001';
      END IF;
      DELETE FROM opportunities WHERE id = (v_row->>'id')::uuid;
      v_result := jsonb_build_object('opportunity_id', v_row->>'id');
    END IF;
  END IF;

  UPDATE ai_actions SET status = 'approved', result = v_result, decided_at = now() WHERE id = a.id;
  RETURN v_result;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.approve_ai_action(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.approve_ai_action(uuid) TO authenticated;
