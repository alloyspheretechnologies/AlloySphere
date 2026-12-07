/**
 * AI Assist API Route
 *
 * Task-based AI help used by the product UI (pitch summary, investor-readiness
 * review, job description, profile bio, application note, startup summary).
 *
 * POST /api/ai/assist  { "task": "startup_summary", "startupSlug": "acme" }
 *   -> { "text": "..." }
 * GET  /api/ai/assist
 *   -> { "limited": boolean, "used": number, "limit": number }
 *
 * Security: same guard as /api/ai/chat (signed in with a completed profile,
 * same-origin, per-user/IP/daily rate limits). Prompts are built on the server
 * from a fixed task list; context is read with the caller's own Supabase
 * client so row-level security applies. A free founder's assist is counted
 * only after the request is valid and the caller may run the task.
 */

import { generate } from '@/lib/ai';
import { assistBodySchema, buildAssistPrompt } from '@/lib/ai/assist';
import { AI_LIMITS, guardAiRequest } from '@/lib/ai/guard';
import { aiAssistAllowed } from '@/lib/billing/limits';
import { FREE_FOUNDER_LIMITS } from '@/lib/billing/plans';
import { getProfileContext } from '@/lib/security/auth';
import { handleRouteError, jsonError, parseJsonBody } from '@/lib/security/http';

export async function POST(req: Request) {
  const gate = await guardAiRequest(req);
  if ('response' in gate) return gate.response;

  try {
    const body = await parseJsonBody(req, assistBodySchema, AI_LIMITS.maxBodyBytes);
    const { system, prompt, maxOutputTokens } = await buildAssistPrompt(gate.ctx, body);

    if (!(await aiAssistAllowed())) {
      return Response.json(
        {
          error: `You have used your ${FREE_FOUNDER_LIMITS.aiAssistsPerMonth} free AI assists this month. Upgrade to Founder Pro for unlimited assists.`,
          code: 'upgrade_required',
        },
        { status: 402 },
      );
    }

    const result = await generate({
      system,
      prompt,
      temperature: 0.6,
      maxOutputTokens: Math.min(maxOutputTokens, AI_LIMITS.maxOutputTokens),
    });

    const text = result.text.trim();
    if (!text) return jsonError(502, 'The assistant returned nothing. Please try again.');
    return Response.json({ text });
  } catch (err) {
    // The AI provider's own quota (e.g. the Gemini free tier) is full.
    if ((err as { statusCode?: number })?.statusCode === 429) {
      return jsonError(429, 'The AI assistant is busy right now. Please try again in a minute.');
    }
    return handleRouteError('api/ai/assist', err);
  }
}

/**
 * How many assists the caller has left this month. Only free founders are
 * limited, and only once billing_settings.enforce_free_limits is on.
 */
export async function GET() {
  const unlimited = { limited: false, used: 0, limit: FREE_FOUNDER_LIMITS.aiAssistsPerMonth };
  try {
    const ctx = await getProfileContext();
    if (!ctx) return jsonError(401, 'Please sign in to use AI features.');
    if (ctx.profile.role !== 'founder') return Response.json(unlimited);

    const db = ctx.supabase;
    const period = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit' })
      .format(new Date())
      .slice(0, 7);

    const [settings, pro, usage] = await Promise.all([
      db.from('billing_settings').select('enforce_free_limits').maybeSingle(),
      db.rpc('is_founder_pro', { p_profile_id: ctx.profile.id }),
      db
        .from('usage_counters')
        .select('count')
        .eq('profile_id', ctx.profile.id)
        .eq('metric', 'ai_assist')
        .eq('period', period)
        .maybeSingle(),
    ]);

    // Billing tables missing (migration not applied yet) or limits off.
    if (settings.error || !settings.data?.enforce_free_limits || pro.data === true) {
      return Response.json(unlimited);
    }
    return Response.json({ limited: true, used: Number(usage.data?.count ?? 0), limit: unlimited.limit });
  } catch (err) {
    return handleRouteError('api/ai/assist', err);
  }
}
