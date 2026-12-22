import { authorizationServerMetadata, publicOrigin } from '@/lib/mcp/oauth';

/** Describes the connector's sign-in endpoints (RFC 8414). */
export async function GET(req: Request) {
  return Response.json(authorizationServerMetadata(publicOrigin(req)), {
    headers: { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'public, max-age=300' },
  });
}
