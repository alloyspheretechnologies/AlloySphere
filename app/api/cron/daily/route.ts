import { NextResponse } from 'next/server';
import { createSupabaseAdminClient } from '@/lib/supabase/server';
import { getClientIp, jsonError, timingSafeEqual } from '@/lib/security/http';
import { logSecurityEvent } from '@/lib/security/audit';
import { runAutopilotForAll } from '@/lib/automation/autopilot';
import { cleanUpOAuth } from '@/lib/mcp/oauth';

/**
 * Daily job, called by Vercel Cron (vercel.json) with
 *   Authorization: Bearer <CRON_SECRET>
 *
 * 1. Reminds founders about applicants waiting 5+ days.
 * 2. Sends each investor a weekly digest of new startups matching their
 *    thesis (the database skips investors who got one in the last week).
 * 3. Runs talent auto-apply for people who turned it on, and clears expired
 *    connector sign-ins.
 * 4. Works out every startup's score again.
 *
 * Jobs 1 and 2 insert notifications; the notifications webhook turns them into
 * emails. Fails closed when CRON_SECRET is missing.
 */
export const dynamic = 'force-dynamic';
export const maxDuration = 300;
/** Stop starting new auto-apply runs after this long; the rest go first tomorrow. */
const AUTOPILOT_BUDGET_MS = 200_000;

function isAuthorized(req: Request): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret || secret.length < 16) return false;
  return timingSafeEqual(req.headers.get('authorization') || '', `Bearer ${secret}`);
}

export async function GET(req: Request) {
  if (!isAuthorized(req)) {
    if (!process.env.CRON_SECRET) console.error('[cron] CRON_SECRET is not configured; rejecting call.');
    else logSecurityEvent('cron_bad_secret', { source: 'cron', ip: getClientIp(req) });
    return jsonError(401, 'Unauthorized');
  }

  const supabase = await createSupabaseAdminClient();
  const [reminders, digests, scores] = await Promise.all([
    supabase.rpc('queue_applicant_reminders', { p_days: 5 }),
    supabase.rpc('queue_investor_digests'),
    supabase.rpc('refresh_all_startup_rankings'),
  ]);

  if (reminders.error) console.error('[cron] applicant reminders failed', reminders.error.message);
  if (digests.error) console.error('[cron] investor digests failed', digests.error.message);
  if (scores.error) console.error('[cron] startup scores failed', scores.error.message);

  // Separate from the jobs above, so a problem here never stops them.
  const autopilot = await runAutopilotForAll(supabase, Date.now() + AUTOPILOT_BUDGET_MS).catch((err) => {
    console.error('[cron] auto-apply failed', err instanceof Error ? err.message : err);
    return null;
  });
  await cleanUpOAuth(supabase).catch((err) => console.error('[cron] connector clean-up failed', err));

  const ok = !reminders.error && !digests.error && !scores.error && autopilot !== null;
  return NextResponse.json(
    {
      ok,
      applicantReminders: reminders.data ?? null,
      investorDigests: digests.data ?? null,
      autopilot,
    },
    { status: ok ? 200 : 500 }
  );
}
