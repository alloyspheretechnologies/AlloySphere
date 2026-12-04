import { createHash } from 'node:crypto';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createSupabaseAdminClient } from '@/lib/supabase/server';
import { getAdminContext } from '@/lib/security/auth';
import { handleRouteError, isSameOrigin, jsonError, parseJsonBody } from '@/lib/security/http';
import { RATE_LIMITS, rateLimit, tooManyRequests } from '@/lib/security/rate-limit';
import { safeRelativePath } from '@/lib/security/sanitize';
import { finishEmail, loadPreferences } from '@/lib/email/recipients';
import { composeProductUpdateEmail, sendEmail, sendEmailBatch, type OutgoingEmail } from '@/lib/services/email.service';

/**
 * Admin-only product update email ("what's new").
 *
 * mode "test" sends only to the signed-in admin. mode "send" goes to every
 * confirmed user in the audience who has email and product updates switched
 * on. Each recipient is claimed in email_log first, so pressing Send twice
 * (or retrying after a timeout) never emails anyone twice.
 */
export const maxDuration = 60;

const bodySchema = z.object({
  subject: z.string().trim().min(3).max(150),
  heading: z.string().trim().min(3).max(150),
  body: z.string().trim().min(10).max(5000),
  ctaLabel: z.string().trim().max(40).optional().or(z.literal('')),
  ctaPath: z.string().trim().max(300).optional().or(z.literal('')),
  audience: z.enum(['all', 'founder', 'investor', 'talent']).default('all'),
  mode: z.enum(['test', 'send']),
});

interface Target {
  profileId: string;
  name: string | null;
  email: string;
  token: string | null;
}

export async function POST(req: Request) {
  if (!isSameOrigin(req)) return jsonError(403, 'Cross-site requests are not allowed.');

  try {
    const ctx = await getAdminContext();
    if (!ctx) return jsonError(403, 'Admins only');

    const limit = await rateLimit(RATE_LIMITS.emailBroadcast, ctx.user.id);
    if (!limit.allowed) return tooManyRequests(limit);

    const input = await parseJsonBody(req, bodySchema, 32 * 1024);
    const ctaPath = input.ctaPath ? safeRelativePath(input.ctaPath) : null;
    if (input.ctaPath && !ctaPath) return jsonError(400, 'Button link must be a path on this site, like /jobs');
    const update = {
      subject: input.subject,
      heading: input.heading,
      body: input.body,
      ctaLabel: input.ctaLabel || undefined,
      ctaPath: ctaPath ?? undefined,
    };

    const admin = await createSupabaseAdminClient();

    if (input.mode === 'test') {
      if (!ctx.user.email) return jsonError(400, 'Your account has no email address');
      const prefs = await loadPreferences(admin, ctx.profile.id);
      const result = await sendEmail(
        composeProductUpdateEmail(
          { email: ctx.user.email, name: null, unsubscribeToken: prefs.unsubscribe_token },
          { ...update, subject: `[Test] ${update.subject}` },
        ),
      );
      if (result.skipped) return jsonError(503, 'Email is not configured (RESEND_API_KEY missing).');
      if (result.error) return jsonError(502, 'Email provider rejected the test email.');
      return NextResponse.json({ sent: 1, to: ctx.user.email });
    }

    // ── Audience ──────────────────────────────────────────────────────
    const { data: optedIn, error: prefsError } = await admin
      .from('notification_preferences')
      .select('user_id, unsubscribe_token')
      .eq('email_enabled', true)
      .eq('email_product_updates', true)
      .limit(10000);
    if (prefsError) throw prefsError;
    const tokenByProfile = new Map((optedIn ?? []).map((p) => [p.user_id as string, p.unsubscribe_token as string]));

    let profileQuery = admin.from('profiles').select('id, user_id, name, role').limit(10000);
    if (input.audience !== 'all') profileQuery = profileQuery.eq('role', input.audience);
    const { data: allProfiles, error: profilesError } = await profileQuery;
    if (profilesError) throw profilesError;
    const profiles = (allProfiles ?? []).filter((p) => tokenByProfile.has(p.id as string));

    const emailByAuthId = new Map<string, string>();
    for (let page = 1; page <= 50; page++) {
      const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
      if (error) throw error;
      for (const u of data.users) {
        if (u.email && (u.email_confirmed_at || u.confirmed_at)) emailByAuthId.set(u.id, u.email);
      }
      if (data.users.length < 1000) break;
    }

    const targets: Target[] = [];
    for (const p of profiles) {
      const email = emailByAuthId.get(p.user_id as string);
      if (email) targets.push({ profileId: p.id as string, name: (p.name as string) ?? null, email, token: tokenByProfile.get(p.id as string) ?? null });
    }
    if (targets.length === 0) return NextResponse.json({ sent: 0, skipped: 0, failed: 0, audience: 0 });

    // ── Claim, then send ──────────────────────────────────────────────
    const broadcastId = createHash('sha256')
      .update([update.subject, update.heading, update.body, update.ctaPath ?? '', input.audience].join('\u0000'))
      .digest('hex')
      .slice(0, 20);
    const keyFor = (t: Target) => `broadcast:${broadcastId}:${t.profileId}`;

    const { data: claimed, error: claimError } = await admin
      .from('email_log')
      .upsert(
        targets.map((t) => ({ dedupe_key: keyFor(t), user_id: t.profileId, kind: 'product_update', status: 'pending' })),
        { onConflict: 'dedupe_key', ignoreDuplicates: true },
      )
      .select('dedupe_key');
    if (claimError) throw claimError;
    const claimedKeys = new Set((claimed ?? []).map((r) => r.dedupe_key as string));
    const toSend = targets.filter((t) => claimedKeys.has(keyFor(t)));

    const emails: OutgoingEmail[] = toSend.map((t) =>
      composeProductUpdateEmail({ email: t.email, name: t.name, unsubscribeToken: t.token }, update),
    );
    const results = await sendEmailBatch(emails);

    let sent = 0;
    let failed = 0;
    const sentKeys: string[] = [];
    for (let i = 0; i < toSend.length; i++) {
      const r = results[i];
      if (r && !r.error && !r.skipped) {
        sent++;
        sentKeys.push(keyFor(toSend[i]));
      } else {
        failed++;
        await finishEmail(admin, keyFor(toSend[i]), {
          status: r?.skipped ? 'skipped' : 'failed',
          error: r?.error ?? r?.skipped ?? 'unknown',
        });
      }
    }
    if (sentKeys.length) await admin.from('email_log').update({ status: 'sent' }).in('dedupe_key', sentKeys);

    if (results.some((r) => r.skipped)) return jsonError(503, 'Email is not configured (RESEND_API_KEY missing).');
    return NextResponse.json({
      audience: targets.length,
      sent,
      failed,
      alreadySent: targets.length - toSend.length,
    });
  } catch (err) {
    return handleRouteError('api/admin/email/broadcast', err);
  }
}
