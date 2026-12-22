import { z } from 'zod';
import { ACTION_SCHEMAS, LOCKED_FIELDS, firstIssue, uuidLike, type AiAction } from '@/lib/automation/types';
import { getProfileContext } from '@/lib/security/auth';
import { handleRouteError, isSameOrigin, jsonError, parseJsonBody } from '@/lib/security/http';
import { RATE_LIMITS, rateLimit, tooManyRequests } from '@/lib/security/rate-limit';

const bodySchema = z.object({
  decision: z.enum(['approve', 'reject']),
  /** The draft as the person edited it. */
  payload: z.record(z.string(), z.unknown()).optional(),
});

/**
 * POST /api/automation/actions/<id>  { decision, payload? }
 * Approves (and carries out) or rejects one AI draft. Runs entirely with the
 * signed-in person's own permissions; see approve_ai_action() in the database.
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isSameOrigin(req)) return jsonError(403, 'Cross-site requests are not allowed.');
  try {
    const { id } = await params;
    if (!uuidLike.safeParse(id).success) return jsonError(404, 'Draft not found.');
    const ctx = await getProfileContext();
    if (!ctx) return jsonError(401, 'Please sign in first.');
    const limit = await rateLimit(RATE_LIMITS.aiActionDecision, ctx.user.id);
    if (!limit.allowed) return tooManyRequests(limit);
    const body = await parseJsonBody(req, bodySchema, 32 * 1024);

    const db = ctx.supabase;
    const { data, error } = await db.from('ai_actions').select('id, kind, payload, status').eq('id', id).eq('profile_id', ctx.profile.id).maybeSingle();
    if (error) throw error;
    if (!data) return jsonError(404, 'Draft not found.');
    const action = data as Pick<AiAction, 'id' | 'kind' | 'payload' | 'status'>;
    if (action.status !== 'pending') return jsonError(409, `This draft was already ${action.status}.`);

    if (body.decision === 'reject') {
      const { error: rejectError } = await db.from('ai_actions').update({ status: 'rejected', decided_at: new Date().toISOString() }).eq('id', id);
      if (rejectError) throw rejectError;
      return Response.json({ status: 'rejected' });
    }

    const locked = Object.fromEntries(LOCKED_FIELDS[action.kind].filter((k) => k in action.payload).map((k) => [k, action.payload[k]]));
    const parsed = ACTION_SCHEMAS[action.kind].safeParse({ ...action.payload, ...body.payload, ...locked });
    if (!parsed.success) return jsonError(400, firstIssue(parsed.error));
    if (body.payload) {
      const title = (parsed.data as { title?: string }).title;
      const { error: saveError } = await db.from('ai_actions').update({ payload: parsed.data, ...(title ? { summary: title } : {}) }).eq('id', id);
      if (saveError) throw saveError;
    }

    const { data: result, error: approveError } = await db.rpc('approve_ai_action', { p_id: id });
    if (approveError) {
      // P0001 / P0002 are written for people (limits, already decided, expired).
      if (approveError.code === 'P0001' || approveError.code === 'P0002') return jsonError(409, approveError.message);
      if (approveError.code === '23505') return jsonError(409, 'This was already sent.');
      if (approveError.code === '42501') return jsonError(403, 'Your account can no longer do this.');
      if (approveError.code === '23514') return jsonError(400, 'Some details in this draft are not allowed. Edit it and try again.');
      throw approveError;
    }
    return Response.json({ status: 'approved', result });
  } catch (err) {
    return handleRouteError('api/automation/actions', err);
  }
}
