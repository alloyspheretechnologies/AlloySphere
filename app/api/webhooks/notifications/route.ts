import { NextResponse } from 'next/server';
import { z } from 'zod';
import { composeNotificationEmail, sendEmail } from '@/lib/services/email.service';
import { planNotificationEmail } from '@/lib/email/catalog';
import { allowsCategory, claimEmail, finishEmail, resolveRecipient } from '@/lib/email/recipients';
import { createSupabaseAdminClient } from '@/lib/supabase/server';
import { getClientIp, handleRouteError, jsonError, parseJsonBody, timingSafeEqual } from '@/lib/security/http';
import { RATE_LIMITS, rateLimit, tooManyRequests } from '@/lib/security/rate-limit';
import { logSecurityEvent } from '@/lib/security/audit';

/**
 * Supabase database webhook: on INSERT into public.notifications, email the user.
 *
 * Flow: plan the email from the notification type (lib/email/catalog), look up
 * the recipient's verified address and email preferences, claim a dedupe key
 * in email_log (so duplicate triggers and retries send once), then send.
 * Skips return 200 so Supabase does not retry them.
 *
 * Configure the webhook in Supabase with header
 *   Authorization: Bearer <WEBHOOK_SECRET>
 * The endpoint fails closed: without a configured secret every call is rejected,
 * in every environment.
 */

// Any UUID-shaped id (zod's .uuid() rejects some valid Postgres ids).
const uuidLike = z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);

const payloadSchema = z.object({
  type: z.string(),
  table: z.string(),
  schema: z.string().optional(),
  record: z
    .object({
      id: uuidLike.optional(),
      user_id: uuidLike,
      type: z.string().max(64),
      title: z.string().max(500),
      body: z.string().max(5000).nullable().optional(),
      data: z.record(z.string(), z.unknown()).nullable().optional(),
      link: z.string().nullable().optional(),
    })
    .passthrough()
    .nullable()
    .optional(),
}).passthrough();

function isAuthorized(req: Request): boolean {
  const secret = process.env.WEBHOOK_SECRET?.trim();
  if (!secret || secret.length < 24) return false;
  const header = req.headers.get('authorization') || '';
  return timingSafeEqual(header, `Bearer ${secret}`);
}

export async function POST(req: Request) {
  if (!isAuthorized(req)) {
    if (!process.env.WEBHOOK_SECRET) console.error('[webhook] WEBHOOK_SECRET is not configured; rejecting call.');
    else logSecurityEvent('webhook_bad_signature', { source: 'notifications', ip: getClientIp(req) });
    return jsonError(401, 'Unauthorized');
  }

  const limit = await rateLimit(RATE_LIMITS.webhook, getClientIp(req));
  if (!limit.allowed) return tooManyRequests(limit);

  try {
    const payload = await parseJsonBody(req, payloadSchema, 64 * 1024);

    if (payload.type !== 'INSERT' || payload.table !== 'notifications' || !payload.record) {
      return jsonError(400, 'Invalid payload');
    }
    const notification = payload.record;

    const plan = planNotificationEmail({
      id: typeof notification.id === 'string' ? notification.id : null,
      user_id: notification.user_id,
      type: notification.type,
      title: notification.title,
      body: notification.body ?? null,
      data: (notification.data as Record<string, unknown> | null | undefined) ?? null,
      link: notification.link ?? null,
    });

    const admin = await createSupabaseAdminClient();
    const recipient = await resolveRecipient(admin, notification.user_id);
    if (!recipient) return NextResponse.json({ skipped: 'no_recipient' });
    if (!allowsCategory(recipient.prefs, plan.category)) {
      return NextResponse.json({ skipped: 'preference_off' });
    }

    const claimed = await claimEmail(admin, {
      dedupeKey: plan.dedupeKey,
      userId: recipient.profileId,
      notificationId: typeof notification.id === 'string' ? notification.id : null,
      kind: `notification:${notification.type}`,
    });
    if (!claimed) return NextResponse.json({ skipped: 'duplicate' });

    const email = composeNotificationEmail(
      { email: recipient.email, name: recipient.name, unsubscribeToken: recipient.prefs.unsubscribe_token },
      plan,
    );
    const result = await sendEmail(email);

    if (result.skipped) {
      await finishEmail(admin, plan.dedupeKey, { status: 'skipped', error: result.skipped });
      return NextResponse.json({ skipped: result.skipped });
    }
    if (result.error) {
      await finishEmail(admin, plan.dedupeKey, { status: 'failed', error: result.error });
      console.error('[webhook] email send failed:', result.error);
      return jsonError(502, 'Email provider error');
    }
    await finishEmail(admin, plan.dedupeKey, { status: 'sent', providerId: result.id });
    return NextResponse.json({ success: true });
  } catch (err) {
    return handleRouteError('api/webhooks/notifications', err);
  }
}
