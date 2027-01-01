import { NextResponse } from 'next/server';
import { createSupabaseAdminClient } from '@/lib/supabase/server';
import { getAuthContext } from '@/lib/security/auth';
import { internalError, isSameOrigin, jsonError } from '@/lib/security/http';
import { listUserFiles, removeUserFiles } from '@/lib/storage/user-files';
import { RATE_LIMITS, rateLimit, tooManyRequests } from '@/lib/security/rate-limit';

/**
 * Permanently delete the signed-in user's account.
 *
 * - Only the caller's own account can be deleted: the user id comes from the
 *   verified session, never from the request.
 * - Same-origin only (CSRF protection on top of SameSite cookies).
 * - Rate limited.
 * - Uploaded files are not part of the database cascade, so they are removed here.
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

    const supabaseAdmin = await createSupabaseAdminClient();
    // Look the files up first, but remove them only once the account is really gone.
    const { data: owned, error: ownedError } = await supabaseAdmin
      .from('startups')
      .select('id, owner:profiles!startups_owner_id_fkey!inner(user_id)')
      .eq('owner.user_id', ctx.user.id);
    const { found, failed } = await listUserFiles(supabaseAdmin, ctx.user.id, (owned ?? []).map((s) => s.id));
    if (ownedError) failed.push('startup pictures');

    // Deleting from auth.users cascades to the profile and owned rows (ON DELETE CASCADE).
    const { error } = await supabaseAdmin.auth.admin.deleteUser(ctx.user.id);

    if (error) {
      return internalError('api/auth/delete-account', error);
    }

    failed.push(...(await removeUserFiles(supabaseAdmin, found)));
    if (failed.length) {
      // The person can't retry without an account, so leave a trace for us to finish by hand.
      console.error(`[account-delete] files left in ${[...new Set(failed)].join(', ')} for deleted user ${ctx.user.id}`);
    }

    await ctx.supabase.auth.signOut();

    return NextResponse.json({ success: true });
  } catch (error) {
    return internalError('api/auth/delete-account', error);
  }
}
