import { NextResponse } from 'next/server';
import { createSupabaseAdminClient } from '@/lib/supabase/server';
import { getAuthContext } from '@/lib/security/auth';
import { internalError, isSameOrigin, jsonError } from '@/lib/security/http';
import { RATE_LIMITS, rateLimit, tooManyRequests } from '@/lib/security/rate-limit';

/**
 * Permanently delete the signed-in user's account.
 *
 * - Only the caller's own account can be deleted: the user id comes from the
 *   verified session, never from the request.
 * - Same-origin only (CSRF protection on top of SameSite cookies).
 * - Rate limited.
 */
export async function POST(req: Request) {
  if (!isSameOrigin(req)) {
    return jsonError(403, 'Cross-site requests are not allowed.');
  }

  try {
    const ctx = await getAuthContext();
    if (!ctx) {
      return jsonError(401, 'Unauthorized');
    }

    const limit = await rateLimit(RATE_LIMITS.accountDelete, ctx.user.id);
    if (!limit.allowed) return tooManyRequests(limit);

    // Deleting from auth.users cascades to the profile and owned rows (ON DELETE CASCADE).
    const supabaseAdmin = await createSupabaseAdminClient();
    const { error } = await supabaseAdmin.auth.admin.deleteUser(ctx.user.id);

    if (error) {
      return internalError('api/auth/delete-account', error);
    }

    await ctx.supabase.auth.signOut();

    return NextResponse.json({ success: true });
  } catch (error) {
    return internalError('api/auth/delete-account', error);
  }
}
