-- Performance hardening for growth (from Supabase's performance advisor, 2026-12-04).
--
-- 1. Index foreign keys that had no covering index. Deletes on the parent row
--    and joins on these columns otherwise scan the whole child table.
-- 2. Wrap auth.uid() in a sub-select inside RLS policies so Postgres evaluates
--    it once per query instead of once per row.
-- 3. Remove duplicate permissive SELECT policies, which Postgres otherwise
--    evaluates twice for every row read.
--
-- Access rules are unchanged: every policy grants exactly what it did before.
-- Safe to re-run. Apply through the SQL editor after a backup (see
-- docs/security/RUNBOOK.md); do not use `supabase db push` on production.

begin;

-- 1. Covering indexes for foreign keys ----------------------------------------
do $$
declare
  fk record;
begin
  for fk in
    select * from (values
      ('achievements',      'badge_id',       'idx_achievements_badge'),
      ('conversations',     'created_by',     'idx_conversations_created_by'),
      ('data_room_access',  'granted_by',     'idx_data_room_access_granted_by'),
      ('document_folders',  'created_by',     'idx_document_folders_created_by'),
      ('startup_documents', 'uploaded_by',    'idx_startup_documents_uploaded_by'),
      ('startup_updates',   'author_id',      'idx_startup_updates_author'),
      ('task_comments',     'author_id',      'idx_task_comments_author'),
      ('tasks',             'reporter_id',    'idx_tasks_reporter'),
      ('user_achievements', 'achievement_id', 'idx_user_achievements_achievement'),
      ('workspace_activity','user_id',        'idx_workspace_activity_user')
    ) as v(tbl, col, idx)
  loop
    if to_regclass('public.' || fk.tbl) is not null then
      execute format('create index if not exists %I on public.%I (%I)', fk.idx, fk.tbl, fk.col);
    end if;
  end loop;
end $$;

-- 2. Evaluate auth.uid() once per query in RLS --------------------------------
alter policy profiles_insert_own on public.profiles
  with check (user_id = (select auth.uid()));

alter policy profiles_update_own on public.profiles
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

alter policy profiles_delete_own on public.profiles
  using (user_id = (select auth.uid()));

do $$
begin
  if to_regclass('public.startup_documents') is not null then
    alter policy startup_documents_insert on public.startup_documents
      with check (is_startup_admin(startup_id) and uploaded_by = (select auth.uid()));
  end if;

  if to_regclass('public.data_room_access') is not null then
    alter policy data_room_access_select on public.data_room_access
      using (investor_id = (select auth.uid()) or is_startup_owner(startup_id) or is_admin());
    alter policy data_room_access_insert on public.data_room_access
      with check (is_startup_owner(startup_id) and granted_by = (select auth.uid()));
  end if;

  if to_regclass('public.document_audit_logs') is not null then
    alter policy document_audit_logs_insert on public.document_audit_logs
      with check (
        user_id = (select auth.uid())
        and exists (select 1 from public.startup_documents d where d.id = document_audit_logs.document_id)
      );
  end if;
end $$;

-- 3. Duplicate permissive SELECT policies -------------------------------------
-- roadmaps / milestones: the *_select policy has the same condition as the
-- FOR ALL *_modify policy, which already covers SELECT. Drop the duplicate.
drop policy if exists roadmaps_select on public.roadmaps;
drop policy if exists milestones_select on public.milestones;

-- startup_roles: anyone signed in may read (startup_roles_select = true); only
-- startup admins may write. Split the FOR ALL policy into write-only policies
-- so reads are checked by one policy.
drop policy if exists startup_roles_modify on public.startup_roles;
drop policy if exists startup_roles_insert on public.startup_roles;
drop policy if exists startup_roles_update on public.startup_roles;
drop policy if exists startup_roles_delete on public.startup_roles;
create policy startup_roles_insert on public.startup_roles
  for insert to authenticated with check (is_startup_admin(startup_id));
create policy startup_roles_update on public.startup_roles
  for update to authenticated using (is_startup_admin(startup_id)) with check (is_startup_admin(startup_id));
create policy startup_roles_delete on public.startup_roles
  for delete to authenticated using (is_startup_admin(startup_id));

commit;
