import { NextResponse } from 'next/server';
import { z } from 'zod';
import { emailService } from '@/lib/services/email.service';
import { createSupabaseAdminClient } from '@/lib/supabase/server';
import { getClientIp, handleRouteError, jsonError, parseJsonBody, timingSafeEqual } from '@/lib/security/http';
import { RATE_LIMITS, rateLimit, tooManyRequests } from '@/lib/security/rate-limit';
import { safeRelativePath, singleLine } from '@/lib/security/sanitize';

/**
 * Supabase database webhook: on INSERT into public.notifications, email the user.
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

    // notifications.user_id is a profiles.id; resolve to the auth user to get the email.
    const supabase = await createSupabaseAdminClient();
    const { data: profile } = await supabase
      .from('profiles')
      .select('user_id')
      .eq('id', notification.user_id)
      .maybeSingle();
    const authUserId = profile?.user_id ?? notification.user_id;

    const { data: userData } = await supabase.auth.admin.getUserById(authUserId);
    const userEmail = userData?.user?.email;
    if (!userEmail) {
      return jsonError(404, 'Recipient not found');
    }

    const site = (process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXT_PUBLIC_APP_URL || '').replace(/\/+$/, '');
    const rawLink = (notification.data as Record<string, unknown> | null | undefined)?.link ?? notification.link;
    const path = safeRelativePath(rawLink);
    const linkUrl = site && path ? `${site}${path}` : '';

    const title = singleLine(notification.title, 200);
    const body = notification.body ?? undefined;

    if (notification.type === 'message') {
      const senderName = title.replace(/^New message from /, '') || 'A user';
      await emailService.sendMessageEmail(userEmail, senderName, body || 'You have a new message.', linkUrl);
    } else if (notification.type === 'connection_request') {
      await emailService.sendConnectionEmail(userEmail, title, body || 'Someone wants to connect with you.', linkUrl);
    } else if (notification.type === 'application_received') {
      await emailService.sendApplicationEmail(userEmail, title, body || 'A new application has been submitted.', linkUrl);
    } else {
      await emailService.sendNotificationEmail(
        userEmail,
        title,
        body || 'You have a new notification on AlloySphere.',
        linkUrl || undefined,
        linkUrl ? 'View Notification' : undefined,
      );
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    return handleRouteError('api/webhooks/notifications', err);
  }
}
