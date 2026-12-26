import 'server-only';

import { createHash, createHmac, randomBytes } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { SITE_URL } from '@/lib/seo/config';

/**
 * Sign-in for the AI connector: a small OAuth 2.1 authorization
 * server (public clients, PKCE S256, rotating refresh tokens, dynamic client
 * registration), as the MCP authorization spec and Claude's connector docs ask.
 *
 * Tokens are random strings that only /api/mcp accepts. They are not Supabase
 * sessions: a connected AI can never call the database directly, and the MCP
 * tools it can reach only read, save drafts for the person to approve, or save
 * an investor's private report.
 * All tables here are service-role only and store SHA-256 hashes.
 */

export const MCP_SCOPE = 'alloysphere';
export const ACCESS_TTL_SEC = 60 * 60;
const REFRESH_TTL_MS = 60 * 24 * 60 * 60 * 1000;
const CODE_TTL_MS = 2 * 60 * 1000;
/** For this long, repeating a refresh gives the same new tokens again, so a lost reply or two refreshes at once don't sign the person out. */
const ROTATION_GRACE_MS = 60 * 1000;

export const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');
const token = (prefix: string) => `${prefix}_${randomBytes(32).toString('base64url')}`;
const inFuture = (ms: number) => new Date(Date.now() + ms).toISOString();

/** The site's own address: fixed in production, the request's host elsewhere (previews, local). */
export function publicOrigin(req: Request): string {
  if (process.env.VERCEL_ENV === 'production') {
    return (process.env.NEXT_PUBLIC_SITE_URL?.trim() || SITE_URL).replace(/\/+$/, '');
  }
  const url = new URL(req.url);
  const host = req.headers.get('x-forwarded-host') || req.headers.get('host') || url.host;
  const proto = req.headers.get('x-forwarded-proto')?.split(',')[0] || url.protocol.replace(':', '');
  return `${proto}://${host}`;
}

export const mcpUrl = (origin: string) => `${origin}/api/mcp`;
export const resourceMetadataUrl = (origin: string) => `${origin}/.well-known/oauth-protected-resource/api/mcp`;

export function protectedResourceMetadata(origin: string) {
  return {
    resource: mcpUrl(origin),
    authorization_servers: [origin],
    scopes_supported: [MCP_SCOPE],
    bearer_methods_supported: ['header'],
    resource_name: 'AlloySphere',
  };
}

export function authorizationServerMetadata(origin: string) {
  return {
    issuer: origin,
    authorization_endpoint: `${origin}/api/oauth/authorize`,
    token_endpoint: `${origin}/api/oauth/token`,
    registration_endpoint: `${origin}/api/oauth/register`,
    response_types_supported: ['code'],
    grant_types_supported: ['authorization_code', 'refresh_token'],
    code_challenge_methods_supported: ['S256'],
    token_endpoint_auth_methods_supported: ['none'],
    scopes_supported: [MCP_SCOPE],
    authorization_response_iss_parameter_supported: true,
  };
}

const LOOPBACK = new Set(['localhost', '127.0.0.1', '[::1]']);

export function isLoopback(uri: string): boolean {
  try {
    const u = new URL(uri);
    return u.protocol === 'http:' && LOOPBACK.has(u.hostname);
  } catch {
    return false;
  }
}

/** https anywhere, or http on the person's own computer. No custom schemes, credentials or fragments. */
export function isAllowedRedirect(uri: string): boolean {
  if (uri.length > 2000) return false;
  try {
    const u = new URL(uri);
    if (u.username || u.password || u.hash) return false;
    return u.protocol === 'https:' || isLoopback(uri);
  } catch {
    return false;
  }
}

/** Exact match, except that the port of a loopback address is ignored (RFC 8252, 7.3). */
export function redirectMatches(registered: readonly string[], candidate: string): boolean {
  if (!isAllowedRedirect(candidate)) return false;
  if (registered.includes(candidate)) return true;
  if (!isLoopback(candidate)) return false;
  const c = new URL(candidate);
  return registered.some((r) => {
    if (!isLoopback(r)) return false;
    const u = new URL(r);
    return u.hostname === c.hostname && u.pathname === c.pathname && u.search === c.search;
  });
}

export function verifyPkce(verifier: string, challenge: string): boolean {
  if (!/^[A-Za-z0-9\-._~]{43,128}$/.test(verifier)) return false;
  return createHash('sha256').update(verifier).digest('base64url') === challenge;
}

/** Adds the answer to the client's redirect address. */
export function redirectWith(uri: string, params: Record<string, string | null | undefined>): string {
  const u = new URL(uri);
  for (const [k, v] of Object.entries(params)) if (v) u.searchParams.set(k, v);
  return u.toString();
}

// ── Sign-in requests ────────────────────────────────────────────────────

export interface AuthRequest {
  id: string;
  client_id: string;
  redirect_uri: string;
  state: string | null;
  expires_at: string;
  profile_id: string | null;
  client: { name: string } | null;
}

export async function getAuthRequest(db: SupabaseClient, id: string): Promise<AuthRequest | null> {
  const { data } = await db
    .from('mcp_auth_requests')
    .select('id, client_id, redirect_uri, state, expires_at, profile_id, client:mcp_clients(name)')
    .eq('id', id)
    .is('code_hash', null)
    .gt('expires_at', new Date().toISOString())
    .maybeSingle();
  return data as unknown as AuthRequest | null;
}

/** Marks a request as approved by this person and returns the one-time code. Null when it was already used. */
export async function approveAuthRequest(db: SupabaseClient, id: string, profileId: string): Promise<string | null> {
  const code = token('asc');
  const { data, error } = await db
    .from('mcp_auth_requests')
    .update({ profile_id: profileId, code_hash: sha256(code), expires_at: inFuture(CODE_TTL_MS) })
    .eq('id', id)
    .is('code_hash', null)
    .gt('expires_at', new Date().toISOString())
    .select('id')
    .maybeSingle();
  if (error) throw error;
  return data ? code : null;
}

// ── Tokens ──────────────────────────────────────────────────────────────

export interface TokenResponse {
  access_token: string;
  token_type: 'Bearer';
  expires_in: number;
  refresh_token: string;
  scope: string;
}

/** New tokens for a refresh token. Always the same ones for the same token, and only this server can work them out. */
function nextTokens(refreshToken: string) {
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret) throw new Error('SUPABASE_SERVICE_ROLE_KEY is not set');
  const derive = (prefix: string) => `${prefix}_${createHmac('sha256', secret).update(`mcp-refresh:${prefix}:${refreshToken}`).digest('base64url')}`;
  return mint(derive('asa'), derive('asr'));
}

function mint(access = token('asa'), refresh = token('asr')) {
  return {
    row: {
      access_hash: sha256(access),
      access_expires_at: inFuture(ACCESS_TTL_SEC * 1000),
      refresh_hash: sha256(refresh),
      refresh_expires_at: inFuture(REFRESH_TTL_MS),
    },
    response: {
      access_token: access,
      token_type: 'Bearer',
      expires_in: ACCESS_TTL_SEC,
      refresh_token: refresh,
      scope: MCP_SCOPE,
    } satisfies TokenResponse,
  };
}

/** Swaps a code for tokens. The code is deleted first, so it works once. */
export async function redeemCode(
  db: SupabaseClient,
  input: { code: string; clientId: string; redirectUri: string; verifier: string },
): Promise<TokenResponse | null> {
  const { data: row, error } = await db
    .from('mcp_auth_requests')
    .delete()
    .eq('code_hash', sha256(input.code))
    .select('client_id, redirect_uri, code_challenge, profile_id, expires_at')
    .maybeSingle();
  if (error) throw error;
  if (!row || !row.profile_id) return null;
  if (row.client_id !== input.clientId || row.redirect_uri !== input.redirectUri) return null;
  if (new Date(row.expires_at).getTime() <= Date.now()) return null;
  if (!verifyPkce(input.verifier, row.code_challenge)) return null;

  const minted = mint();
  const { error: insertError } = await db
    .from('mcp_connections')
    .insert({ profile_id: row.profile_id, client_id: row.client_id, ...minted.row });
  if (insertError) throw insertError;
  return minted.response;
}

/** Rotates a refresh token. Repeating it within the grace period returns the same tokens; reusing it later ends the connection. */
export async function refreshTokens(db: SupabaseClient, input: { refreshToken: string; clientId: string }): Promise<TokenResponse | null> {
  const hash = sha256(input.refreshToken);
  const now = new Date().toISOString();
  const minted = nextTokens(input.refreshToken);
  const { data, error } = await db
    .from('mcp_connections')
    .update({ ...minted.row, prev_refresh_hash: hash, rotated_at: now })
    .eq('refresh_hash', hash)
    .eq('client_id', input.clientId)
    .gt('refresh_expires_at', now)
    .select('id')
    .maybeSingle();
  if (error) throw error;
  if (data) return minted.response;

  const graceStart = new Date(Date.now() - ROTATION_GRACE_MS).toISOString();
  const { data: repeated, error: repeatError } = await db
    .from('mcp_connections')
    .select('access_expires_at')
    .eq('prev_refresh_hash', hash)
    .eq('refresh_hash', minted.row.refresh_hash)
    .eq('client_id', input.clientId)
    .gte('rotated_at', graceStart)
    .maybeSingle();
  if (repeatError) throw repeatError;
  if (repeated) {
    const left = Math.floor((new Date(repeated.access_expires_at).getTime() - Date.now()) / 1000);
    return { ...minted.response, expires_in: Math.max(1, left) };
  }

  await db
    .from('mcp_connections')
    .delete()
    .eq('prev_refresh_hash', hash)
    .lt('rotated_at', graceStart);
  return null;
}

/** Accounts that can connect an AI app. The role decides which tools it gets. */
export const CONNECTOR_ROLES = ['founder', 'talent', 'investor'] as const;
export type ConnectorRole = (typeof CONNECTOR_ROLES)[number];
export const isConnectorRole = (role: unknown): role is ConnectorRole => (CONNECTOR_ROLES as readonly unknown[]).includes(role);

export interface McpConnection {
  role: ConnectorRole;
  id: string;
  profileId: string;
  clientId: string;
  clientName: string;
}

/** Who a bearer token belongs to, or null. */
export async function verifyAccessToken(db: SupabaseClient, bearer: string): Promise<McpConnection | null> {
  if (!/^asa_[A-Za-z0-9_-]{43}$/.test(bearer)) return null;
  const { data, error } = await db
    .from('mcp_connections')
    .select('id, profile_id, client_id, last_used_at, client:mcp_clients(name), profile:profiles(role)')
    .eq('access_hash', sha256(bearer))
    .gt('access_expires_at', new Date().toISOString())
    .maybeSingle();
  if (error) throw error;
  const role = (data?.profile as unknown as { role: string } | null)?.role;
  if (!data || !isConnectorRole(role)) return null;
  // Good enough for "last used today" in the UI without a write per call.
  if (!data.last_used_at || Date.now() - new Date(data.last_used_at).getTime() > 5 * 60_000) {
    await db.from('mcp_connections').update({ last_used_at: new Date().toISOString() }).eq('id', data.id);
  }
  const client = data.client as unknown as { name: string } | null;
  return { role, id: data.id, profileId: data.profile_id, clientId: data.client_id, clientName: client?.name ?? 'AI app' };
}

/** Removes expired sign-in requests, and apps that registered but never connected. */
export async function cleanUpOAuth(db: SupabaseClient): Promise<void> {
  const now = new Date().toISOString();
  await db.from('mcp_auth_requests').delete().lt('expires_at', now);
  await db.from('mcp_connections').delete().lt('refresh_expires_at', now);
  const { data } = await db
    .from('mcp_clients')
    .select('id, mcp_connections(id), mcp_auth_requests(id)')
    .lt('created_at', new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString())
    .limit(500);
  const unused = ((data ?? []) as unknown as { id: string; mcp_connections: unknown[]; mcp_auth_requests: unknown[] }[])
    .filter((c) => !c.mcp_connections.length && !c.mcp_auth_requests.length)
    .map((c) => c.id);
  if (unused.length) await db.from('mcp_clients').delete().in('id', unused);
}
