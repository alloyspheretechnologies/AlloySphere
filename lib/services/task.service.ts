import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { analyticsService } from '@/lib/services/analytics.service';
import { dueDateToTimestamp, TASK_TITLE_MAX } from '@/lib/tasks';
import type { Task, TaskStatus } from '@/lib/types';

const COLUMNS = 'id, workspace_id, title, status, assignee_id, reporter_id, due_date, completed_at, created_at';

export type TeamTask = Pick<
  Task,
  'id' | 'workspace_id' | 'title' | 'status' | 'assignee_id' | 'reporter_id' | 'due_date' | 'completed_at' | 'created_at'
>;

/** A row the person may not change comes back as nothing changed, not as an error. */
const changed = (error: unknown, rows: unknown[] | null) => error ?? (rows?.length ? null : new Error('Task not found'));

/** Shared to-do list of a startup's team. Every active member can read and change it (row security). */
export const taskService = {
  async list(workspaceId: string) {
    const { data, error } = await getSupabaseBrowserClient()
      .from('tasks')
      .select(COLUMNS)
      .eq('workspace_id', workspaceId)
      .order('created_at', { ascending: false })
      .limit(300);
    return { data: (data ?? []) as TeamTask[], error };
  },

  async listMineOpen(workspaceId: string, profileId: string) {
    const { data, error } = await getSupabaseBrowserClient()
      .from('tasks')
      .select(COLUMNS)
      .eq('workspace_id', workspaceId)
      .eq('assignee_id', profileId)
      .in('status', ['todo', 'in_progress', 'in_review'])
      .order('due_date', { ascending: true, nullsFirst: false })
      .limit(5);
    return { data: (data ?? []) as TeamTask[], error };
  },

  async create(input: { workspaceId: string; reporterId: string; title: string; assigneeId: string | null; dueDay: string }) {
    const { error } = await getSupabaseBrowserClient().from('tasks').insert({
      workspace_id: input.workspaceId,
      reporter_id: input.reporterId,
      title: input.title.trim().slice(0, TASK_TITLE_MAX),
      assignee_id: input.assigneeId,
      due_date: dueDateToTimestamp(input.dueDay),
    });
    if (!error) analyticsService.track('task_created', { assigned: !!input.assigneeId });
    return { error };
  },

  async setStatus(taskId: string, status: TaskStatus) {
    const { data, error } = await getSupabaseBrowserClient().from('tasks').update({ status }).eq('id', taskId).select('id');
    const problem = changed(error, data);
    if (!problem && status === 'done') analyticsService.track('task_completed');
    return { error: problem };
  },

  async assign(taskId: string, assigneeId: string | null) {
    const { data, error } = await getSupabaseBrowserClient().from('tasks').update({ assignee_id: assigneeId }).eq('id', taskId).select('id');
    return { error: changed(error, data) };
  },

  async remove(taskId: string) {
    const { data, error } = await getSupabaseBrowserClient().from('tasks').delete().eq('id', taskId).select('id');
    return { error: changed(error, data) };
  },
};
