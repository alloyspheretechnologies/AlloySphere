import { getProfileContext } from '@/lib/security/auth';
import { handleRouteError, isSameOrigin, jsonError } from '@/lib/security/http';
import { RATE_LIMITS, rateLimit, tooManyRequests } from '@/lib/security/rate-limit';
import { revalidateStartupPages } from '@/lib/startup/revalidate';

/** Clears the cached public pages of a startup after its team posts, hires or removes something. */
export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  if (!isSameOrigin(req)) return jsonError(403, 'Cross-site requests are not allowed.');
  try {
    const ctx = await getProfileContext();
    if (!ctx) return jsonError(401, 'Please sign in first.');
    const limit = await rateLimit(RATE_LIMITS.publicPageRefresh, ctx.user.id);
    if (!limit.allowed) return tooManyRequests(limit);

    const { slug } = await params;
    const { data: startup } = await ctx.supabase.from('startups').select('id, slug, owner_id').eq('slug', slug).maybeSingle();
    if (!startup) return jsonError(404, 'Startup not found.');
    if (startup.owner_id !== ctx.profile.id) {
      const { data: member } = await ctx.supabase
        .from('startup_members')
        .select('id')
        .eq('startup_id', startup.id)
        .eq('user_id', ctx.profile.id)
        .eq('status', 'active')
        .maybeSingle();
      if (!member) return jsonError(403, 'Only the team can do this.');
    }

    revalidateStartupPages(startup.slug);
    return Response.json({ ok: true });
  } catch (err) {
    return handleRouteError('api/startups/refresh', err);
  }
}
