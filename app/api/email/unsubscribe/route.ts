import { NextResponse } from 'next/server';
import { createSupabaseAdminClient } from '@/lib/supabase/server';
import { applyUnsubscribe, parseUnsubscribeParams } from '@/lib/email/unsubscribe';
import { getClientIp, internalError, jsonError } from '@/lib/security/http';
import { RATE_LIMITS, rateLimit, tooManyRequests } from '@/lib/security/rate-limit';

/**
 * RFC 8058 one-click unsubscribe target (the List-Unsubscribe header).
 * Mail providers POST here with no cookies and no Origin header, so the
 * random token in the URL is the only credential. GET does nothing, because
 * link scanners prefetch URLs; people clicking the footer link land on the
 * /unsubscribe page instead, which asks them to confirm.
 */
export async function POST(req: Request) {
  const limit = await rateLimit(RATE_LIMITS.unsubscribe, getClientIp(req));
  if (!limit.allowed) return tooManyRequests(limit);

  const url = new URL(req.url);
  const params = parseUnsubscribeParams(url.searchParams.get('token'), url.searchParams.get('c'));
  if (!params) return jsonError(400, 'Invalid unsubscribe link');

  try {
    const admin = await createSupabaseAdminClient();
    const updated = await applyUnsubscribe(admin, params.token, params.scope);
    // Same answer whether or not the token matched, so tokens cannot be probed.
    if (!updated) console.warn('[unsubscribe] token did not match any preferences row');
    return NextResponse.json({ success: true });
  } catch (err) {
    return internalError('api/email/unsubscribe', err);
  }
}

export function GET(req: Request) {
  const url = new URL(req.url);
  return NextResponse.redirect(new URL(`/unsubscribe${url.search}`, url.origin), 303);
}
