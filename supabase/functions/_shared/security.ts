// Shared security helpers for AlloySphere Edge Functions.
import { createClient, type SupabaseClient, type User } from 'https://esm.sh/@supabase/supabase-js@2';

const allowedOrigins = (Deno.env.get('ALLOWED_ORIGINS') ?? 'https://alloysphere.online,https://www.alloysphere.online')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

export function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get('origin') ?? '';
  return {
    'Access-Control-Allow-Origin': allowedOrigins.includes(origin) ? origin : allowedOrigins[0] ?? '',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  };
}

export function json(req: Request, body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(req), 'Content-Type': 'application/json' },
  });
}

/** Log details server-side, return a generic message to the caller. */
export function serverError(req: Request, context: string, error: unknown): Response {
  console.error(`[${context}]`, error);
  return json(req, { error: 'Internal error' }, 500);
}

export function serviceClient(): SupabaseClient {
  return createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '', {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function bearer(req: Request): string | null {
  const h = req.headers.get('Authorization') ?? '';
  return h.startsWith('Bearer ') ? h.slice(7).trim() : null;
}

function timingSafeEqual(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const ab = enc.encode(a);
  const bb = enc.encode(b);
  let diff = ab.length ^ bb.length;
  for (let i = 0; i < Math.max(ab.length, bb.length); i++) diff |= (ab[i] ?? 0) ^ (bb[i] ?? 0);
  return diff === 0;
}

/** True only when the caller presents the service-role key (server-to-server calls). */
export function isServiceRoleCaller(req: Request): boolean {
  const token = bearer(req);
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  return !!token && !!key && timingSafeEqual(token, key);
}

/**
 * Resolve the signed-in user from their access token. The anon key is also a
 * valid JWT (verify_jwt accepts it), so this check is what proves a real user.
 */
export async function requireUser(req: Request, supabase: SupabaseClient): Promise<User | null> {
  const token = bearer(req);
  if (!token) return null;
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data?.user) return null;
  return data.user;
}

export const SELF_SERVICE_ROLES = ['founder', 'talent', 'investor'];
