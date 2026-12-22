import { runAutopilot } from '@/lib/automation/autopilot';
import { guardAiRequest } from '@/lib/ai/guard';
import { handleRouteError, jsonError } from '@/lib/security/http';
import { RATE_LIMITS, rateLimit, tooManyRequests } from '@/lib/security/rate-limit';
import { createSupabaseAdminClient } from '@/lib/supabase/server';

export const maxDuration = 60;

/** "Find roles now": one auto-apply run for the signed-in person, under their own rules. */
export async function POST(req: Request) {
  const gate = await guardAiRequest(req);
  if ('response' in gate) return gate.response;
  try {
    const { profile, user } = gate.ctx;
    if (profile.role !== 'talent') return jsonError(403, 'Auto-apply is for talent accounts.');
    const limit = await rateLimit(RATE_LIMITS.autopilotRun, user.id);
    if (!limit.allowed) return tooManyRequests(limit);
    return Response.json(await runAutopilot(await createSupabaseAdminClient(), profile.id));
  } catch (err) {
    return handleRouteError('api/automation/autopilot', err);
  }
}
