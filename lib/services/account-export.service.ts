import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import type { Profile } from '@/lib/types';

type Row = Record<string, unknown>;

/**
 * Everything this account wrote or was sent, for "Export your data". Reads run
 * as the signed-in person, so row security keeps other people's data out. If one
 * part can't be read the export fails, rather than handing over a file with a
 * hole nobody can see.
 */
export async function exportAccountData(profile: Profile, email: string | null) {
  const db = getSupabaseBrowserClient();
  const PAGE = 1000;

  // The API returns at most 1,000 rows at a time.
  const all = async (table: string, column: string, values: string[], columns = '*'): Promise<Row[]> => {
    const rows: Row[] = [];
    for (let at = 0; at < values.length; at += 100) {
      for (let from = 0; ; from += PAGE) {
        const { data, error } = await db.from(table).select(columns).in(column, values.slice(at, at + 100)).order('id').range(from, from + PAGE - 1);
        if (error) throw error;
        rows.push(...((data ?? []) as unknown as Row[]));
        if ((data ?? []).length < PAGE) break;
      }
    }
    return rows.map(({ search_vector: _index, ...row }) => row);
  };
  const mine = (table: string, column: string, columns?: string) => all(table, column, [profile.id], columns);

  const [startups, memberships, applications, posts, comments, conversations, asInvestor, asFounder, savedRoles, savedStartups, notifications, tasks] =
    await Promise.all([
      mine('startups', 'owner_id'),
      mine('startup_members', 'user_id'),
      mine('applications', 'applicant_id'),
      mine('posts', 'author_id'),
      mine('post_comments', 'author_id'),
      mine('conversation_participants', 'user_id', 'id, conversation_id'),
      mine('pitch_requests', 'investor_id'),
      mine('pitch_requests', 'founder_id'),
      mine('saved_opportunities', 'user_id'),
      mine('saved_startups', 'user_id'),
      mine('notifications', 'user_id'),
      mine('tasks', 'assignee_id'),
    ]);

  const startupIds = startups.map((s) => s.id as string);
  const [roles, updates, messages] = await Promise.all([
    all('opportunities', 'startup_id', startupIds),
    all('startup_updates', 'startup_id', startupIds),
    all('messages', 'conversation_id', conversations.map((c) => c.conversation_id as string), 'id, conversation_id, sender_id, content, created_at'),
  ]);

  const { search_vector: _index, ...ownProfile } = profile as Profile & { search_vector?: unknown };
  return {
    exported_at: new Date().toISOString(),
    email,
    profile: ownProfile,
    startups,
    startup_roles: roles,
    startup_updates: updates,
    team_memberships: memberships,
    applications,
    posts,
    comments,
    messages,
    pitch_requests: [...asInvestor, ...asFounder],
    saved_roles: savedRoles,
    saved_startups: savedStartups,
    tasks_assigned_to_you: tasks,
    notifications,
  };
}
