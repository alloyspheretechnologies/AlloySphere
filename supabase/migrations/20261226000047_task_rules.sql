-- Team task rules.
--
-- Until now any workspace member could assign a task to ANY profile on the
-- site, and the person got a notification and an email with text of the
-- sender's choosing. Only active members of the same team can be given a task
-- now, and the author of a task is always the person who created it.
--
-- Also fixed: the author is told about status changes (the old check compared
-- a profile id with an auth id), nobody is notified about their own actions,
-- and both notifications open the tasks page.
--
-- And a founder whose team has tasks can delete their account: the activity
-- log used to add a row for a workspace that was being deleted, which stopped
-- the whole deletion. The log now also names the person who made the change.
--
-- Safe to run more than once. Changes no existing rows.

BEGIN;

CREATE OR REPLACE FUNCTION public.enforce_task_rules()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  v_actor uuid := auth_profile_id();
BEGIN
  IF TG_OP = 'INSERT' THEN
    -- No signed-in person means a server job, which may name the author itself.
    IF v_actor IS NOT NULL THEN
      NEW.reporter_id := v_actor;
    END IF;
  ELSE
    -- Keep the author and the workspace, except that deleting the author's account clears the author.
    IF v_actor IS NOT NULL AND NEW.reporter_id IS NOT NULL THEN
      NEW.reporter_id := OLD.reporter_id;
    END IF;
    NEW.workspace_id := OLD.workspace_id;
  END IF;

  IF char_length(btrim(NEW.title)) NOT BETWEEN 1 AND 200 THEN
    RAISE EXCEPTION 'A task needs a title of 1 to 200 characters' USING ERRCODE = '22023';
  END IF;

  IF NEW.assignee_id IS NOT NULL
     AND (TG_OP = 'INSERT' OR NEW.assignee_id IS DISTINCT FROM OLD.assignee_id)
     AND NOT EXISTS (
       SELECT 1
       FROM workspaces w
       JOIN startup_members sm ON sm.startup_id = w.startup_id
       WHERE w.id = NEW.workspace_id
         AND sm.user_id = NEW.assignee_id
         AND sm.status = 'active'
     ) THEN
    RAISE EXCEPTION 'Tasks can only be assigned to active team members' USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_task_rules ON public.tasks;
CREATE TRIGGER trg_enforce_task_rules
  BEFORE INSERT OR UPDATE ON public.tasks
  FOR EACH ROW EXECUTE FUNCTION public.enforce_task_rules();

CREATE OR REPLACE FUNCTION public.notify_task_assigned()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
BEGIN
  IF NEW.assignee_id IS NOT NULL
     AND (TG_OP = 'INSERT' OR NEW.assignee_id IS DISTINCT FROM OLD.assignee_id)
     AND NEW.assignee_id IS DISTINCT FROM auth_profile_id() THEN
    PERFORM create_notification(
      NEW.assignee_id,
      'task_assigned',
      'New task assigned to you',
      NEW.title,
      jsonb_build_object(
        'task_id', NEW.id,
        'workspace_id', NEW.workspace_id,
        'project_id', NEW.project_id,
        'link', '/workspace/tasks'
      )
    );
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.notify_task_updated()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status
     AND NEW.reporter_id IS NOT NULL
     AND NEW.reporter_id IS DISTINCT FROM auth_profile_id()
     -- Someone who left the team no longer hears about its work.
     AND EXISTS (
       SELECT 1
       FROM workspaces w
       JOIN startup_members sm ON sm.startup_id = w.startup_id
       WHERE w.id = NEW.workspace_id
         AND sm.user_id = NEW.reporter_id
         AND sm.status = 'active'
     ) THEN
    PERFORM create_notification(
      NEW.reporter_id,
      'task_updated',
      CASE NEW.status::text
        WHEN 'todo' THEN 'Task moved back to To do'
        WHEN 'in_progress' THEN 'Task started'
        WHEN 'in_review' THEN 'Task ready for review'
        WHEN 'done' THEN 'Task finished'
        ELSE 'Task cancelled'
      END,
      NEW.title,
      jsonb_build_object(
        'task_id', NEW.id,
        'old_status', OLD.status::text,
        'new_status', NEW.status::text,
        'status', NEW.status::text,
        'link', '/workspace/tasks'
      )
    );
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.log_workspace_activity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
BEGIN
  IF TG_TABLE_NAME = 'tasks' THEN
    INSERT INTO workspace_activity (workspace_id, user_id, action, entity_type, entity_id, metadata)
    SELECT
      w.id,
      -- NULL when that account is being deleted.
      (SELECT p.id FROM profiles p WHERE p.id = COALESCE(auth_profile_id(), NEW.reporter_id, NEW.assignee_id)),
      CASE TG_OP WHEN 'INSERT' THEN 'task_created' ELSE 'task_updated' END,
      'task',
      NEW.id,
      jsonb_build_object('title', NEW.title, 'status', NEW.status::text)
    FROM workspaces w
    WHERE w.id = NEW.workspace_id;
  END IF;
  RETURN NEW;
END;
$$;

-- Deleting an account clears its name from tasks and deletes its startups in the
-- same step. When one task carries the name twice (author and assignee),
-- PostgreSQL checks the task against the workspace that has just gone and
-- refuses. Removing those tasks, and the activity log, first avoids that.
CREATE OR REPLACE FUNCTION public.remove_owned_startup_tasks()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
BEGIN
  DELETE FROM tasks t
  USING workspaces w, startups s
  WHERE t.workspace_id = w.id AND w.startup_id = s.id AND s.owner_id = OLD.id;
  DELETE FROM workspace_activity a
  USING workspaces w, startups s
  WHERE a.workspace_id = w.id AND w.startup_id = s.id AND s.owner_id = OLD.id;
  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trg_remove_owned_startup_tasks ON public.profiles;
CREATE TRIGGER trg_remove_owned_startup_tasks
  BEFORE DELETE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.remove_owned_startup_tasks();

REVOKE ALL ON FUNCTION public.remove_owned_startup_tasks() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.log_workspace_activity() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.enforce_task_rules() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.notify_task_assigned() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.notify_task_updated() FROM PUBLIC, anon, authenticated;

COMMIT;
