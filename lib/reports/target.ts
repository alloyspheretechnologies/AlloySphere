import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { singleLine } from '@/lib/security/sanitize';
import type { ReportKind } from './reasons';

type Row = Record<string, any>;
interface Target { name: string; excerpt: string | null; path: string }

const person = (p: Row | null) => p?.name || 'a member';
const profilePath = (p: Row) => `/${p.role === 'investor' || p.role === 'talent' ? p.role : 'profile'}/${p.id}`;

/** Where each kind of thing lives, and how to describe it in the report. */
const LOOKUP: Record<ReportKind, { table: string; columns: string; describe: (row: Row) => Target }> = {
  post: {
    table: 'posts',
    columns: 'id, content, author:profiles!posts_author_id_fkey(name)',
    describe: (r) => ({ name: `Post by ${person(r.author)}`, excerpt: r.content, path: '/feed' }),
  },
  comment: {
    table: 'post_comments',
    columns: 'id, content, author:profiles!post_comments_author_id_fkey(name)',
    describe: (r) => ({ name: `Comment by ${person(r.author)}`, excerpt: r.content, path: '/feed' }),
  },
  message: {
    table: 'messages',
    columns: 'id, content, sender:profiles!messages_sender_id_fkey(id, name, role)',
    describe: (r) => ({ name: `Message from ${person(r.sender)}`, excerpt: r.content, path: r.sender ? profilePath(r.sender) : '/home' }),
  },
  profile: {
    table: 'profiles',
    columns: 'id, name, role, headline, bio',
    describe: (r) => ({ name: `Profile of ${person(r)}`, excerpt: [r.headline, r.bio].filter(Boolean).join('\n') || null, path: profilePath(r) }),
  },
  startup: {
    table: 'startups',
    columns: 'id, name, slug, description',
    describe: (r) => ({ name: `Startup ${r.name}`, excerpt: r.description, path: `/startup/${r.slug}` }),
  },
  role: {
    table: 'opportunities',
    columns: 'id, title, description, startup:startups(name)',
    describe: (r) => ({ name: `Role ${r.title} at ${r.startup?.name || 'a startup'}`, excerpt: r.description, path: `/opportunities/${r.id}` }),
  },
};

/** Reads the thing with the reporter's own access, so nobody can report (or probe) what they can't see. */
export async function findReportTarget(supabase: SupabaseClient, kind: ReportKind, id: string): Promise<Target | null> {
  const { table, columns, describe } = LOOKUP[kind];
  const { data, error } = await supabase.from(table).select(columns).eq('id', id).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const target = describe(data as Row);
  return { ...target, name: singleLine(target.name, 200), excerpt: target.excerpt?.slice(0, 2000) || null };
}
