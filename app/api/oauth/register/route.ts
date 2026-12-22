import { z } from 'zod';
import { isAllowedRedirect } from '@/lib/mcp/oauth';
import { getClientIp, HttpError, internalError, parseJsonBody } from '@/lib/security/http';
import { RATE_LIMITS, rateLimit, tooManyRequests } from '@/lib/security/rate-limit';
import { singleLine } from '@/lib/security/sanitize';
import { createSupabaseAdminClient } from '@/lib/supabase/server';

const bodySchema = z.looseObject({
  client_name: z.string().max(500).optional(),
  redirect_uris: z.array(z.string().max(2000)).min(1).max(10),
});

/**
 * Dynamic client registration (RFC 7591). AI apps call this once before
 * the person signs in. Open to anyone by design: registering gives no
 * access until a founder approves the app on the consent page.
 */
export async function POST(req: Request) {
  const limit = await rateLimit(RATE_LIMITS.oauthRegister, getClientIp(req));
  if (!limit.allowed) return tooManyRequests(limit);

  try {
    const body = await parseJsonBody(req, bodySchema, 16 * 1024);
    // Some apps (Cursor, Grok Bot) list a custom-scheme address next to a web
    // one. Keep the addresses we accept; the reply says which those are, and
    // sign-in only ever returns to a kept one.
    const redirectUris = body.redirect_uris.filter(isAllowedRedirect);
    if (!redirectUris.length) {
      return Response.json(
        { error: 'invalid_redirect_uri', error_description: 'Use https, or http on localhost.' },
        { status: 400 },
      );
    }
    const name = singleLine(body.client_name, 100) || 'AI app';
    const db = await createSupabaseAdminClient();
    const { data, error } = await db
      .from('mcp_clients')
      .insert({ name, redirect_uris: redirectUris })
      .select('id, created_at')
      .single();
    if (error) throw error;
    return Response.json(
      {
        client_id: data.id,
        client_id_issued_at: Math.floor(new Date(data.created_at).getTime() / 1000),
        client_name: name,
        redirect_uris: redirectUris,
        grant_types: ['authorization_code', 'refresh_token'],
        response_types: ['code'],
        token_endpoint_auth_method: 'none',
      },
      { status: 201 },
    );
  } catch (err) {
    if (err instanceof HttpError) {
      return Response.json({ error: 'invalid_client_metadata', error_description: err.publicMessage }, { status: 400 });
    }
    return internalError('api/oauth/register', err);
  }
}
