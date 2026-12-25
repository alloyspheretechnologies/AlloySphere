import { createMcpHandler } from '@modelcontextprotocol/server';
import { publicOrigin, resourceMetadataUrl, verifyAccessToken } from '@/lib/mcp/oauth';
import { buildMcpServer } from '@/lib/mcp/server';
import { internalError } from '@/lib/security/http';
import { RATE_LIMITS, rateLimit, tooManyRequests } from '@/lib/security/rate-limit';
import { createSupabaseAdminClient } from '@/lib/supabase/server';

/**
 * AlloySphere's MCP endpoint, for the AI apps a founder, talent or investor connects (Claude,
 * ChatGPT, Codex, Grok and others). Works with both current (2026-07-28) and 2025-era clients. Every
 * call needs a token from /api/oauth/token; without one the 401 tells the app
 * where to send the person to sign in.
 */
async function handle(req: Request): Promise<Response> {
  const origin = publicOrigin(req);
  const unauthorized = (error?: string) =>
    Response.json(
      { error: error ?? 'unauthorized', error_description: 'Connect your AlloySphere account.' },
      {
        status: 401,
        headers: {
          'WWW-Authenticate': `Bearer resource_metadata="${resourceMetadataUrl(origin)}"${error ? `, error="${error}"` : ''}`,
        },
      },
    );

  try {
    const bearer = /^Bearer\s+(\S+)$/i.exec(req.headers.get('authorization') ?? '')?.[1];
    if (!bearer) return unauthorized();
    const db = await createSupabaseAdminClient();
    const conn = await verifyAccessToken(db, bearer);
    if (!conn) return unauthorized('invalid_token');
    const limit = await rateLimit(RATE_LIMITS.mcpPerConnection, conn.id);
    if (!limit.allowed) return tooManyRequests(limit);

    const handler = createMcpHandler(() => buildMcpServer(db, conn, origin), {
      maxRequestBodySize: 256 * 1024,
      // The tools never change while an app is connected, so there is nothing to
      // listen for. An open stream would only run until the function times out.
      maxSubscriptions: 0,
      onerror: (err) => console.error('[mcp] request error', err.message),
    });
    return await handler.fetch(req);
  } catch (err) {
    return internalError('api/mcp', err);
  }
}

export { handle as GET, handle as POST, handle as DELETE };
