import 'server-only';

import type { SupabaseClient } from '@supabase/supabase-js';
import { hasPlaceholder, type ActionKind } from '@/lib/automation/types';
import type { McpConnection } from './oauth';

/** What the connector's founder, talent and investor tools have in common. */

export interface ToolContext {
  db: SupabaseClient;
  conn: McpConnection;
  origin: string;
}

/** A problem the AI (or person) can fix. The message is shown as is. */
export class ToolError extends Error {}

export const MAX_PENDING_DRAFTS = 20;
export const MAX_DRAFTS_PER_DAY = 60;

/* eslint-disable @typescript-eslint/no-explicit-any */
export type Row = Record<string, any>;

export function unwrap<T>(res: { data: T | null; error: { message: string } | null }): T | null {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}

export const clip = (v: unknown, max: number) => {
  const s = String(v ?? '').trim();
  return s.length > max ? `${s.slice(0, max)}…` : s;
};

/** One part of a long list, so an answer never outgrows what AI apps accept. */
export const page = <T>(name: string, items: T[], { limit, offset }: { limit: number; offset: number }) => ({
  [name]: items.slice(offset, offset + limit),
  next_offset: offset + limit < items.length ? offset + limit : null,
});

/** Drafts of one kind that the person can still approve. Expired ones are kept as history and never block a new draft. */
export const waitingDrafts = ({ db, conn }: ToolContext, kind: ActionKind) =>
  db.from('ai_actions').select('payload').eq('profile_id', conn.profileId).eq('kind', kind).eq('status', 'pending')
    .gt('expires_at', new Date().toISOString());

export function refusePlaceholders(...texts: (string | null | undefined)[]) {
  if (texts.some((t) => t && hasPlaceholder(t))) {
    throw new ToolError('This draft still has [placeholders]. Ask the person for the missing details, then save it again without square brackets.');
  }
}

export async function saveDraft(ctx: ToolContext, startupId: string | null, kind: ActionKind, payload: Row, summary: string) {
  const { db, conn, origin } = ctx;
  const [pending, today] = await Promise.all([
    db.from('ai_actions').select('id', { count: 'exact', head: true }).eq('profile_id', conn.profileId).eq('status', 'pending')
      .gt('expires_at', new Date().toISOString()),
    db.from('ai_actions').select('id', { count: 'exact', head: true }).eq('profile_id', conn.profileId)
      .gt('created_at', new Date(Date.now() - 86_400_000).toISOString()),
  ]);
  if (pending.error || today.error) throw new Error((pending.error ?? today.error)!.message);
  if ((pending.count ?? 0) >= MAX_PENDING_DRAFTS) {
    throw new ToolError(`${MAX_PENDING_DRAFTS} drafts are already waiting. Ask the person to go through them at ${origin}/automation first.`);
  }
  if ((today.count ?? 0) >= MAX_DRAFTS_PER_DAY) throw new ToolError('The daily limit for AI drafts is reached. Try again tomorrow.');

  const saved = await db
      .from('ai_actions')
      .insert({
        profile_id: conn.profileId,
        startup_id: startupId,
        kind,
        payload,
        summary: clip(summary, 280),
        source: 'connector',
        client_name: clip(conn.clientName, 90),
      })
      .select('id, expires_at')
      .single();
  if (saved.error?.code === '23505') throw new ToolError('A draft for this is already waiting for approval. Withdraw it to replace it.');
  const row = unwrap<Row>(saved)!;
  return {
    draft_id: row.id,
    status: 'waiting for the person\'s approval, not published or sent',
    review_link: `${origin}/automation`,
    expires_at: row.expires_at,
  };
}

export async function listDrafts(ctx: ToolContext) {
  const rows = unwrap<Row[]>(
    await ctx.db
      .from('ai_actions')
      .select('id, kind, summary, status, created_at, decided_at, expires_at')
      .eq('profile_id', ctx.conn.profileId)
      .gt('created_at', new Date(Date.now() - 30 * 86_400_000).toISOString())
      .order('created_at', { ascending: false })
      .limit(40),
  ) ?? [];
  return {
    review_link: `${ctx.origin}/automation`,
    drafts: rows.map(({ id, expires_at, ...r }) => ({
      draft_id: id,
      ...r,
      status: r.status === 'pending' && new Date(expires_at).getTime() <= Date.now() ? 'expired' : r.status,
    })),
  };
}

export async function withdrawDraft(ctx: ToolContext, args: { draft_id: string }) {
  const row = unwrap<Row>(
    await ctx.db
      .from('ai_actions')
      .update({ status: 'rejected', decided_at: new Date().toISOString(), result: { withdrawn_by: 'ai' } })
      .eq('id', args.draft_id)
      .eq('profile_id', ctx.conn.profileId)
      .eq('source', 'connector')
      .eq('status', 'pending')
      .select('id')
      .maybeSingle(),
  );
  if (!row) throw new ToolError('No draft with that id is waiting for approval.');
  return { draft_id: row.id, status: 'withdrawn' };
}
