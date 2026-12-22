import { protectedResourceMetadata, publicOrigin } from '@/lib/mcp/oauth';

/** Tells an AI app which server signs people in for /api/mcp (RFC 9728). */
export async function GET(req: Request) {
  return Response.json(protectedResourceMetadata(publicOrigin(req)), {
    headers: { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'public, max-age=300' },
  });
}
