/** Team task rules shared by the page and its tests. */
import type { TaskStatus } from '@/lib/types';

export const TASK_TITLE_MAX = 160;

export const TASK_STATUS_LABEL: Record<TaskStatus, string> = {
  todo: 'To do',
  in_progress: 'In progress',
  in_review: 'In review',
  done: 'Done',
  cancelled: 'Cancelled',
};

/** The three lists on the page. A status set elsewhere still lands in one of them. */
export const TASK_GROUPS: { status: 'todo' | 'in_progress' | 'done'; statuses: TaskStatus[] }[] = [
  { status: 'todo', statuses: ['todo'] },
  { status: 'in_progress', statuses: ['in_progress', 'in_review'] },
  { status: 'done', statuses: ['done', 'cancelled'] },
];

/** A due date is a calendar day. Stored at noon UTC, read back in UTC, so no time zone moves it. */
export function dueDateToTimestamp(day: string): string | null {
  return /^\d{4}-\d{2}-\d{2}$/.test(day) ? `${day}T12:00:00.000Z` : null;
}

export function dueDay(timestamp: string | null): string | null {
  return timestamp ? new Date(timestamp).toISOString().slice(0, 10) : null;
}

export function localDay(now = new Date()): string {
  const two = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}

export function isOverdue(task: { due_date: string | null; status: TaskStatus }, now = new Date()): boolean {
  const day = dueDay(task.due_date);
  return !!day && task.status !== 'done' && task.status !== 'cancelled' && day < localDay(now);
}

export function dueLabel(timestamp: string | null): string | null {
  if (!timestamp) return null;
  return new Date(timestamp).toLocaleDateString('en-IN', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' });
}

/** Soonest due first, tasks without a date after them, newest first among equals. */
export function byDue(a: { due_date: string | null; created_at: string }, b: { due_date: string | null; created_at: string }): number {
  if (a.due_date !== b.due_date) {
    if (!a.due_date) return 1;
    if (!b.due_date) return -1;
    return a.due_date < b.due_date ? -1 : 1;
  }
  return a.created_at < b.created_at ? 1 : -1;
}
