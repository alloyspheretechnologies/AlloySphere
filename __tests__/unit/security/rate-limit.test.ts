/**
 * @jest-environment node
 */
import { __resetMemoryRateLimits, rateLimit, rateLimitHeaders, tooManyRequests } from '@/lib/security/rate-limit';

const rule = { name: 'test', limit: 3, windowSec: 60 };

describe('rateLimit (memory fallback)', () => {
  const env = { ...process.env };
  beforeEach(() => {
    __resetMemoryRateLimits();
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
  });
  afterAll(() => {
    process.env = env;
  });

  it('allows up to the limit then blocks', async () => {
    const results = [];
    for (let i = 0; i < 5; i++) results.push(await rateLimit(rule, 'user-1'));
    expect(results.map((r) => r.allowed)).toEqual([true, true, true, false, false]);
    expect(results[4].remaining).toBe(0);
    expect(results[0].backend).toBe('memory');
  });

  it('tracks identifiers independently', async () => {
    for (let i = 0; i < 3; i++) await rateLimit(rule, 'user-1');
    expect((await rateLimit(rule, 'user-1')).allowed).toBe(false);
    expect((await rateLimit(rule, 'user-2')).allowed).toBe(true);
  });

  it('builds a 429 response with Retry-After', async () => {
    for (let i = 0; i < 4; i++) await rateLimit(rule, 'u');
    const blocked = await rateLimit(rule, 'u');
    const res = tooManyRequests(blocked);
    expect(res.status).toBe(429);
    expect(res.headers.get('Retry-After')).toBeTruthy();
    expect(rateLimitHeaders(blocked)['X-RateLimit-Remaining']).toBe('0');
  });
});

describe('rateLimit (Upstash Redis)', () => {
  const env = { ...process.env };
  const realFetch = global.fetch;
  beforeEach(() => {
    __resetMemoryRateLimits();
    process.env.UPSTASH_REDIS_REST_URL = 'https://redis.example';
    process.env.UPSTASH_REDIS_REST_TOKEN = 'token';
  });
  afterEach(() => {
    global.fetch = realFetch;
  });
  afterAll(() => {
    process.env = env;
  });

  it('uses the shared counter', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => [{ result: 4 }, { result: 0 }, { result: 42 }],
    }) as unknown as typeof fetch;
    const r = await rateLimit(rule, 'user-1');
    expect(r).toMatchObject({ allowed: false, backend: 'redis', resetSec: 42 });
    const [url, init] = (global.fetch as jest.Mock).mock.calls[0];
    expect(url).toBe('https://redis.example/pipeline');
    expect(init.headers.Authorization).toBe('Bearer token');
    expect(JSON.parse(init.body)[0]).toEqual(['INCR', 'rl:test:user-1']);
  });

  it('fails closed for expensive endpoints when the store is down', async () => {
    global.fetch = jest.fn().mockRejectedValue(new Error('down')) as unknown as typeof fetch;
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const r = await rateLimit({ ...rule, failClosed: true }, 'user-1');
    expect(r.allowed).toBe(false);
  });

  it('falls back to memory for normal endpoints when the store is down', async () => {
    global.fetch = jest.fn().mockRejectedValue(new Error('down')) as unknown as typeof fetch;
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const r = await rateLimit(rule, 'user-1');
    expect(r).toMatchObject({ allowed: true, backend: 'memory' });
  });
});
