/**
 * Fixed-window rate limiting that works on Vercel serverless.
 *
 * When UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN are set, counters
 * live in Upstash Redis (REST API over fetch, no extra dependency), so limits
 * are shared across every serverless instance and region.
 *
 * Without them it falls back to an in-memory map. That still slows down a
 * single attacker hitting a warm instance, but it is NOT a real distributed
 * limit; production should configure Upstash (see .env.example).
 *
 * If Redis is configured but unreachable the limiter fails open for normal
 * endpoints (availability) and closed for endpoints marked `failClosed`
 * (expensive ones such as AI generation).
 */

export interface RateLimitRule {
  /** Unique name for this limit, e.g. "ai:user". */
  name: string;
  /** Max requests allowed per window. */
  limit: number;
  /** Window length in seconds. */
  windowSec: number;
  /** Deny requests when the shared store is unavailable. */
  failClosed?: boolean;
}

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  /** Seconds until the window resets. */
  resetSec: number;
  backend: 'redis' | 'memory';
}

/** Central catalogue so limits are easy to review and tune. */
export const RATE_LIMITS = {
  aiPerUser: { name: 'ai:user', limit: 20, windowSec: 60 * 10, failClosed: true },
  aiPerIp: { name: 'ai:ip', limit: 40, windowSec: 60 * 10, failClosed: true },
  aiDailyPerUser: { name: 'ai:user:day', limit: 200, windowSec: 60 * 60 * 24, failClosed: true },
  startupImage: { name: 'startup:image:user', limit: 30, windowSec: 60 * 10 },
  startupDelete: { name: 'startup:delete:user', limit: 5, windowSec: 60 * 60 },
  report: { name: 'report:user', limit: 10, windowSec: 60 * 60 },
  accountDelete: { name: 'account:delete', limit: 3, windowSec: 60 * 60 },
  webhook: { name: 'webhook:notifications', limit: 600, windowSec: 60 },
  authCallback: { name: 'auth:callback:ip', limit: 30, windowSec: 60 * 5 },
  publicApi: { name: 'api:public:ip', limit: 120, windowSec: 60 },
  unsubscribe: { name: 'email:unsubscribe:ip', limit: 30, windowSec: 60 * 10 },
  emailPreferences: { name: 'email:preferences:user', limit: 60, windowSec: 60 * 10 },
  emailBroadcast: { name: 'email:broadcast:user', limit: 10, windowSec: 60 * 60 },
  billingCheckout: { name: 'billing:checkout:user', limit: 10, windowSec: 60 * 10 },
  billingVerify: { name: 'billing:verify:user', limit: 30, windowSec: 60 * 10 },
  oauthRegister: { name: 'oauth:register:ip', limit: 60, windowSec: 60 * 10 },
  oauthAuthorize: { name: 'oauth:authorize:ip', limit: 60, windowSec: 60 * 10 },
  oauthConsent: { name: 'oauth:consent:user', limit: 30, windowSec: 60 * 10 },
  oauthToken: { name: 'oauth:token:ip', limit: 600, windowSec: 60 },
  mcpPerConnection: { name: 'mcp:connection', limit: 120, windowSec: 60 },
  aiActionDecision: { name: 'automation:decision:user', limit: 60, windowSec: 60 * 10 },
  publicPageRefresh: { name: 'startup:refresh:user', limit: 60, windowSec: 60 * 10 },
  autopilotRun: { name: 'automation:autopilot:user', limit: 6, windowSec: 60 * 60 },
} satisfies Record<string, RateLimitRule>;

// ── In-memory fallback ──────────────────────────────────────────────────

const memoryStore = new Map<string, { count: number; resetAt: number }>();
const MAX_MEMORY_KEYS = 10_000;

function memoryHit(key: string, rule: RateLimitRule, now: number): RateLimitResult {
  const existing = memoryStore.get(key);
  if (!existing || existing.resetAt <= now) {
    if (memoryStore.size >= MAX_MEMORY_KEYS) {
      for (const [k, v] of memoryStore) {
        if (v.resetAt <= now) memoryStore.delete(k);
      }
      if (memoryStore.size >= MAX_MEMORY_KEYS) memoryStore.clear();
    }
    const entry = { count: 1, resetAt: now + rule.windowSec * 1000 };
    memoryStore.set(key, entry);
    return { allowed: true, limit: rule.limit, remaining: rule.limit - 1, resetSec: rule.windowSec, backend: 'memory' };
  }
  existing.count += 1;
  const resetSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
  return {
    allowed: existing.count <= rule.limit,
    limit: rule.limit,
    remaining: Math.max(0, rule.limit - existing.count),
    resetSec,
    backend: 'memory',
  };
}

/** Test helper. */
export function __resetMemoryRateLimits() {
  memoryStore.clear();
}

// ── Upstash Redis (REST) ────────────────────────────────────────────────

async function redisHit(
  key: string,
  rule: RateLimitRule,
  url: string,
  token: string,
): Promise<RateLimitResult> {
  // INCR then set the expiry only when the key is new (NX), then read TTL.
  const res = await fetch(`${url.replace(/\/$/, '')}/pipeline`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify([
      ['INCR', key],
      ['EXPIRE', key, String(rule.windowSec), 'NX'],
      ['TTL', key],
    ]),
    cache: 'no-store',
    signal: AbortSignal.timeout(1500),
  });
  if (!res.ok) throw new Error(`rate limit store responded ${res.status}`);
  const data = (await res.json()) as Array<{ result?: number; error?: string }>;
  const count = Number(data?.[0]?.result);
  const ttl = Number(data?.[2]?.result);
  if (!Number.isFinite(count)) throw new Error('rate limit store returned an invalid response');
  const resetSec = Number.isFinite(ttl) && ttl > 0 ? ttl : rule.windowSec;
  return {
    allowed: count <= rule.limit,
    limit: rule.limit,
    remaining: Math.max(0, rule.limit - count),
    resetSec,
    backend: 'redis',
  };
}

/**
 * Count one request for `identifier` against `rule`.
 * `identifier` should be a user id or an IP address, never raw user input.
 */
export async function rateLimit(rule: RateLimitRule, identifier: string): Promise<RateLimitResult> {
  const key = `rl:${rule.name}:${identifier}`;
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();

  if (url && token) {
    try {
      return await redisHit(key, rule, url, token);
    } catch (err) {
      console.error('[rate-limit] shared store unavailable:', err instanceof Error ? err.message : err);
      if (rule.failClosed) {
        return { allowed: false, limit: rule.limit, remaining: 0, resetSec: 30, backend: 'redis' };
      }
    }
  }
  return memoryHit(key, rule, Date.now());
}

/** Standard rate limit headers for a response. */
export function rateLimitHeaders(result: RateLimitResult): Record<string, string> {
  const headers: Record<string, string> = {
    'X-RateLimit-Limit': String(result.limit),
    'X-RateLimit-Remaining': String(result.remaining),
    'X-RateLimit-Reset': String(result.resetSec),
  };
  if (!result.allowed) headers['Retry-After'] = String(result.resetSec);
  return headers;
}

/** A ready-made HTTP 429 response. */
export function tooManyRequests(result: RateLimitResult): Response {
  return Response.json(
    { error: 'Too many requests. Please wait a moment and try again.' },
    { status: 429, headers: rateLimitHeaders(result) },
  );
}
