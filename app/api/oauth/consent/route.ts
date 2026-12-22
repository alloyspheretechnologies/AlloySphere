import { z } from 'zod';
import { uuidLike } from '@/lib/automation/types';
import { approveAuthRequest, getAuthRequest, isConnectorRole, publicOrigin, redirectWith } from '@/lib/mcp/oauth';
import { getProfileContext } from '@/lib/security/auth';
import { handleRouteError, isSameOrigin, jsonError, parseJsonBody } from '@/lib/security/http';
import { RATE_LIMITS, rateLimit, tooManyRequests } from '@/lib/security/rate-limit';
import { createSupabaseAdminClient } from '@/lib/supabase/server';

const bodySchema = z.object({ request: uuidLike, decision: z.enum(['allow', 'deny']) });

/**
 * The person's answer on the consent page. Replies with the address to send
 * the browser to (the page navigates itself, because our CSP does not let a
 * form redirect to another site).
 */
export async function POST(req: Request) {
  if (!isSameOrigin(req)) return jsonError(403, 'Cross-site requests are not allowed.');
  try {
    const ctx = await getProfileContext();
    if (!ctx) return jsonError(401, 'Please sign in first.');
    const limit = await rateLimit(RATE_LIMITS.oauthConsent, ctx.user.id);
    if (!limit.allowed) return tooManyRequests(limit);

    const body = await parseJsonBody(req, bodySchema, 1024);
    const db = await createSupabaseAdminClient();
    const request = await getAuthRequest(db, body.request);
    if (!request) return jsonError(410, 'This connection request has expired. Start again from your AI app.');
    const iss = publicOrigin(req);

    if (body.decision === 'deny') {
      await db.from('mcp_auth_requests').delete().eq('id', request.id);
      return Response.json({ redirect: redirectWith(request.redirect_uri, { error: 'access_denied', state: request.state, iss }) });
    }
    if (!isConnectorRole(ctx.profile.role) || !ctx.profile.onboarding_complete) {
      return jsonError(403, 'Finish setting up your account first, then connect again from your AI app.');
    }
    const code = await approveAuthRequest(db, request.id, ctx.profile.id);
    if (!code) return jsonError(410, 'This connection request was already used. Start again from your AI app.');
    return Response.json({ redirect: redirectWith(request.redirect_uri, { code, state: request.state, iss }) });
  } catch (err) {
    return handleRouteError('api/oauth/consent', err);
  }
}
