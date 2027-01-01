import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createSupabaseAdminClient } from '@/lib/supabase/server';
import { getAdminContext } from '@/lib/security/auth';
import { handleRouteError, isSameOrigin, jsonError, parseJsonBody } from '@/lib/security/http';

/**
 * Admin decisions on cohort applications and startup verifications.
 * The database triggers notify the founder (and so email them).
 */
const uuid = z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);

const bodySchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('cohort'),
    id: uuid,
    status: z.enum(['accepted', 'waitlisted', 'declined']),
    note: z.string().trim().max(600).optional(),
  }),
  z.object({
    kind: z.literal('verification'),
    id: uuid,
    status: z.enum(['verified', 'rejected']),
    dpiitVerified: z.boolean().optional(),
    note: z.string().trim().max(600).optional(),
  }),
  z.object({ kind: z.literal('report'), id: uuid, status: z.enum(['handled', 'open']) }),
]);

export async function POST(req: Request) {
  if (!isSameOrigin(req)) return jsonError(403, 'Cross-site requests are not allowed.');
  try {
    const ctx = await getAdminContext();
    if (!ctx) return jsonError(403, 'Admins only');

    const input = await parseJsonBody(req, bodySchema, 8 * 1024);
    const admin = await createSupabaseAdminClient();
    const now = new Date().toISOString();

    if (input.kind === 'cohort') {
      const { error } = await admin
        .from('cohort_applications')
        .update({ status: input.status, review_note: input.note || null, reviewed_at: now })
        .eq('id', input.id);
      if (error) return jsonError(400, 'Could not save the decision.');
    } else if (input.kind === 'report') {
      const { error } = await admin
        .from('reports')
        .update({ status: input.status, handled_at: input.status === 'handled' ? now : null })
        .eq('id', input.id);
      if (error) return jsonError(400, 'Could not save the decision.');
    } else {
      const { error } = await admin
        .from('startup_verifications')
        .update({
          status: input.status,
          dpiit_verified: input.status === 'verified' && !!input.dpiitVerified,
          reviewer_note: input.note || null,
          reviewed_at: now,
        })
        .eq('startup_id', input.id);
      if (error) return jsonError(400, 'Could not save the decision.');
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleRouteError('admin review', err);
  }
}
