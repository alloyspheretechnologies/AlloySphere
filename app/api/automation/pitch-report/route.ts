import { z } from 'zod';
import { guardAiRequest } from '@/lib/ai/guard';
import { loadPitch, writePitchReport } from '@/lib/automation/pitch-report';
import { uuidLike } from '@/lib/automation/types';
import { handleRouteError, jsonError, parseJsonBody } from '@/lib/security/http';

// Reading a deck takes the model longer than a normal answer.
export const maxDuration = 60;

const bodySchema = z.object({ pitch_request_id: uuidLike });

/**
 * POST /api/automation/pitch-report  { pitch_request_id } -> { report }
 * Writes (or rewrites) the signed-in investor's private report on a pitch.
 */
export async function POST(req: Request) {
  const gate = await guardAiRequest(req);
  if ('response' in gate) return gate.response;
  try {
    const { ctx } = gate;
    if (ctx.profile.role !== 'investor') return jsonError(403, 'Pitch reports are for investors.');
    const body = await parseJsonBody(req, bodySchema, 1024);
    const pitch = await loadPitch(ctx, body.pitch_request_id);
    const report = await writePitchReport(ctx, pitch);
    const { error } = await ctx.supabase
      .from('pitch_reports')
      .upsert({ pitch_request_id: body.pitch_request_id, investor_id: ctx.profile.id, report, created_at: report.written_at });
    if (error) throw error;
    return Response.json({ report });
  } catch (err) {
    const e = err as { statusCode?: number; lastError?: { statusCode?: number } };
    if (e?.statusCode === 429 || e?.lastError?.statusCode === 429) {
      return jsonError(429, 'The AI is busy right now. Please try again in a minute.');
    }
    return handleRouteError('api/automation/pitch-report', err);
  }
}
