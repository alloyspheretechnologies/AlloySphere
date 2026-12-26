import { byDue, dueDateToTimestamp, dueDay, isOverdue, localDay } from '@/lib/tasks';

describe('team tasks', () => {
  it('keeps the chosen calendar day and refuses anything else', () => {
    expect(dueDay(dueDateToTimestamp('2027-01-05'))).toBe('2027-01-05');
    expect(dueDateToTimestamp('')).toBeNull();
    expect(dueDateToTimestamp('5 Jan')).toBeNull();
  });

  it('is overdue from the day after, and never once finished', () => {
    const now = new Date(2027, 0, 5, 23, 30);
    expect(localDay(now)).toBe('2027-01-05');
    expect(isOverdue({ due_date: dueDateToTimestamp('2027-01-05'), status: 'todo' }, now)).toBe(false);
    expect(isOverdue({ due_date: dueDateToTimestamp('2027-01-04'), status: 'in_progress' }, now)).toBe(true);
    expect(isOverdue({ due_date: dueDateToTimestamp('2027-01-04'), status: 'done' }, now)).toBe(false);
    expect(isOverdue({ due_date: null, status: 'todo' }, now)).toBe(false);
  });

  it('lists the soonest due first and undated tasks last', () => {
    const t = (id: string, due: string | null, created: string) => ({ id, due_date: due, created_at: created });
    const rows = [t('none', null, '3'), t('late', '2027-02-01', '2'), t('soon', '2027-01-01', '1')];
    expect(rows.sort(byDue).map((r) => r.id)).toEqual(['soon', 'late', 'none']);
  });
});
