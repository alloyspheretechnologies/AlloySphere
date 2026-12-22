import { after } from 'next/server';
import { mcpUrl, publicOrigin, cleanUpOAuth, redeemCode, refreshTokens } from '@/lib/mcp/oauth';
import { uuidLike } from '@/lib/automation/types';
import { getClientIp, internalError } from '@/lib/security/http';
import { RATE_LIMITS, rateLimit, tooManyRequests } from '@/lib/security/rate-limit';
import { createSupabaseAdminClient } from '@/lib/supabase/server';

const oauthError = (error: string, description: string) =>
  Response.json({ error, error_description: description }, { status: 400 });

/** Swaps a code, or a refresh token, for a new pair of tokens (RFC 6749). */
export async function POST(req: Request) {
  // Everyone using Claude on the web shares Anthropic's addresses, so this
  // per-address limit is generous; codes and tokens are not guessable.
  const limit = await rateLimit(RATE_LIMITS.oauthToken, getClientIp(req));
  if (!limit.allowed) return tooManyRequests(limit);

  try {
    if (!(req.headers.get('content-type') ?? '').toLowerCase().includes('application/x-www-form-urlencoded')) {
      return oauthError('invalid_request', 'Send the request as application/x-www-form-urlencoded.');
    }
    const text = await req.text();
    if (text.length > 16 * 1024) return oauthError('invalid_request', 'The request is too long.');
    const form = new URLSearchParams(text);
    const clientId = form.get('client_id') ?? '';
    if (!uuidLike.safeParse(clientId).success) return oauthError('invalid_client', 'Unknown app.');
    const resource = form.get('resource');
    if (resource && resource.replace(/\/+$/, '') !== mcpUrl(publicOrigin(req))) return oauthError('invalid_target', 'Unknown resource.');

    const db = await createSupabaseAdminClient();
    const grant = form.get('grant_type');
    if (grant === 'authorization_code') {
      const tokens = await redeemCode(db, {
        code: form.get('code') ?? '',
        clientId,
        redirectUri: form.get('redirect_uri') ?? '',
        verifier: form.get('code_verifier') ?? '',
      });
      after(() => cleanUpOAuth(db).catch((e) => console.error('[oauth] clean-up failed', e)));
      return tokens ? Response.json(tokens) : oauthError('invalid_grant', 'The code is invalid, used or expired.');
    }
    if (grant === 'refresh_token') {
      const tokens = await refreshTokens(db, { refreshToken: form.get('refresh_token') ?? '', clientId });
      return tokens ? Response.json(tokens) : oauthError('invalid_grant', 'The refresh token is invalid or expired.');
    }
    return oauthError('unsupported_grant_type', 'Use authorization_code or refresh_token.');
  } catch (err) {
    return internalError('api/oauth/token', err);
  }
}
