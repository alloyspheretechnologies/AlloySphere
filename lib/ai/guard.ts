import 'server-only';

import { z } from 'zod';
import { AI_MODELS, DEFAULT_MODEL, type AIModel } from './config';
import { getProfileContext, type ProfileContext } from '@/lib/security/auth';
import { getClientIp, isSameOrigin, jsonError } from '@/lib/security/http';
import { RATE_LIMITS, rateLimit, tooManyRequests } from '@/lib/security/rate-limit';

/**
 * Models callers may request. The flagship models are deliberately excluded so
 * a client cannot force the most expensive model; change this list on purpose.
 */
export const ALLOWED_CLIENT_MODELS: readonly AIModel[] = [
  DEFAULT_MODEL,
  AI_MODELS.openai.GPT_4_1_MINI,
  AI_MODELS.openai.GPT_4_1_NANO,
  AI_MODELS.anthropic.CLAUDE_HAIKU_3_5,
];

export const AI_LIMITS = {
  maxPromptChars: 8_000,
  maxSystemChars: 2_000,
  maxMessages: 40,
  maxTotalChars: 32_000,
  maxOutputTokens: 2_048,
  maxBodyBytes: 128 * 1024,
} as const;

export const modelSchema = z
  .string()
  .refine((m): m is AIModel => (ALLOWED_CLIENT_MODELS as readonly string[]).includes(m), 'model not allowed')
  .optional();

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
