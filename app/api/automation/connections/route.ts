import { z } from 'zod';
import { uuidLike } from '@/lib/automation/types';
import { mcpUrl, publicOrigin } from '@/lib/mcp/oauth';
import { getProfileContext } from '@/lib/security/auth';
import { handleRouteError, isSameOrigin, jsonError, parseJsonBody } from '@/lib/security/http';
import { createSupabaseAdminClient } from '@/lib/supabase/server';

/** AI apps connected to the signed-in account, and the address to connect more. Never returns tokens. */
export async function GET(req: Request) {
  try {
    const ctx = await getProfileContext();
    if (!ctx) return jsonError(401, 'Please sign in first.');
    const db = await createSupabaseAdminClient();
    const { data, error } = await db
      .from('mcp_connections')
      .select('id, created_at, last_used_at, client:mcp_clients(name)')
      .eq('profile_id', ctx.profile.id)
      .gt('refresh_expires_at', new Date().toISOString())
      .order('created_at', { ascending: false });
    if (error) throw error;
    const connections = ((data ?? []) as unknown as { id: string; created_at: string; last_used_at: string | null; client: { name: string } | null }[]).map(
      ({ client, ...c }) => ({ ...c, name: client?.name ?? 'AI app' }),
    );
    return Response.json({ url: mcpUrl(publicOrigin(req)), connections }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    return handleRouteError('api/automation/connections', err);
  }
}

/** Disconnects one app. Its tokens stop working at once. */
export async function DELETE(req: Request) {
  if (!isSameOrigin(req)) return jsonError(403, 'Cross-site requests are not allowed.');
  try {
    const ctx = await getProfileContext();
    if (!ctx) return jsonError(401, 'Please sign in first.');
    const { id } = await parseJsonBody(req, z.object({ id: uuidLike }), 1024);
    const db = await createSupabaseAdminClient();
    const { error } = await db.from('mcp_connections').delete().eq('id', id).eq('profile_id', ctx.profile.id);
    if (error) throw error;
    return Response.json({ ok: true });
  } catch (err) {
    return handleRouteError('api/automation/connections', err);
  }
}
