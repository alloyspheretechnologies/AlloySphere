import { mcpUrl, publicOrigin, redirectMatches, redirectWith } from '@/lib/mcp/oauth';
import { uuidLike } from '@/lib/automation/types';
import { getClientIp, internalError, jsonError } from '@/lib/security/http';
import { RATE_LIMITS, rateLimit, tooManyRequests } from '@/lib/security/rate-limit';
import { createSupabaseAdminClient } from '@/lib/supabase/server';

/**
 * Start of the connector sign-in. Checks the request, stores it, and sends the
 * person to the consent page (/automation/connect), which needs a signed-in
 * AlloySphere account. Until the app and its address are known to be genuine,
 * errors are shown here and never redirected.
 */
export async function GET(req: Request) {
  const limit = await rateLimit(RATE_LIMITS.oauthAuthorize, getClientIp(req));
  if (!limit.allowed) return tooManyRequests(limit);

  try {
    const origin = publicOrigin(req);
    const q = new URL(req.url).searchParams;
    const clientId = q.get('client_id') ?? '';
    const redirectUri = q.get('redirect_uri') ?? '';
    if (!uuidLike.safeParse(clientId).success) return jsonError(400, 'Unknown app. Remove the connector and add it again.');

    const db = await createSupabaseAdminClient();
    const { data: client, error } = await db.from('mcp_clients').select('id, redirect_uris').eq('id', clientId).maybeSingle();
    if (error) throw error;
    if (!client) return jsonError(400, 'Unknown app. Remove the connector and add it again.');
    if (!redirectMatches(client.redirect_uris, redirectUri)) return jsonError(400, 'This app sent an address it did not register.');

    const state = q.get('state');
    const fail = (code: string, description: string) =>
      Response.redirect(redirectWith(redirectUri, { error: code, error_description: description, state, iss: origin }), 302);

    if (q.get('response_type') !== 'code') return fail('unsupported_response_type', 'Only the code flow is supported.');
    const challenge = q.get('code_challenge') ?? '';
    if (q.get('code_challenge_method') !== 'S256' || !/^[A-Za-z0-9_-]{43}$/.test(challenge)) {
      return fail('invalid_request', 'PKCE with S256 is required.');
    }
    const resource = q.get('resource');
    if (resource && resource.replace(/\/+$/, '') !== mcpUrl(origin)) return fail('invalid_target', 'Unknown resource.');
    if (state && state.length > 4000) return jsonError(400, 'The request is too long.');

    const { data: created, error: insertError } = await db
      .from('mcp_auth_requests')
      .insert({ client_id: client.id, redirect_uri: redirectUri, state, code_challenge: challenge })
      .select('id')
      .single();
    if (insertError) throw insertError;
    return Response.redirect(`${origin}/automation/connect?request=${created.id}`, 302);
  } catch (err) {
    return internalError('api/oauth/authorize', err);
  }
}
