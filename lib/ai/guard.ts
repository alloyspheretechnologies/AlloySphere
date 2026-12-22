import 'server-only';

import { getProfileContext, type ProfileContext } from '@/lib/security/auth';
import { getClientIp, isSameOrigin, jsonError } from '@/lib/security/http';
import { RATE_LIMITS, rateLimit, tooManyRequests } from '@/lib/security/rate-limit';

/**
 * Gate every AI request: same-origin, signed in with a completed profile, and
 * within per-user, per-IP and daily budgets. Returns a Response to send back
 * when the request must be refused.
 */
export async function guardAiRequest(req: Request): Promise<{ ctx: ProfileContext } | { response: Response }> {
  if (!isSameOrigin(req)) return { response: jsonError(403, 'Cross-site requests are not allowed.') };

  const ctx = await getProfileContext();
  if (!ctx) return { response: jsonError(401, 'Please sign in to use AI features.') };
  if (!ctx.profile.onboarding_complete) {
    return { response: jsonError(403, 'Finish onboarding to use AI features.') };
  }

  const ip = getClientIp(req);
  const checks = await Promise.all([
    rateLimit(RATE_LIMITS.aiPerUser, ctx.user.id),
    rateLimit(RATE_LIMITS.aiDailyPerUser, ctx.user.id),
    rateLimit(RATE_LIMITS.aiPerIp, ip),
  ]);
  const blocked = checks.find((c) => !c.allowed);
  if (blocked) return { response: tooManyRequests(blocked) };

  return { ctx };
}
