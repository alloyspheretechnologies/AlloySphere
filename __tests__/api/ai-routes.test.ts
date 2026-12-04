/**
 * @jest-environment node
 *
 * Regression tests for the AI endpoints, which previously had no
 * authentication (anyone could spend AI credits).
 */
jest.mock('ai', () => ({
  streamText: jest.fn(() => ({ toTextStreamResponse: () => new Response('streamed') })),
  generateText: jest.fn(async () => ({ text: 'generated' })),
  convertToModelMessages: jest.fn((m: unknown) => m),
}));

const mockGetProfileContext = jest.fn();
jest.mock('@/lib/security/auth', () => ({
  getProfileContext: () => mockGetProfileContext(),
}));

const mockAiAssistAllowed = jest.fn();
jest.mock('@/lib/billing/limits', () => ({
  aiAssistAllowed: () => mockAiAssistAllowed(),
}));

import { POST as chat } from '@/app/api/ai/chat/route';
import { POST as generate } from '@/app/api/ai/generate/route';
import { __resetMemoryRateLimits } from '@/lib/security/rate-limit';
import { streamText } from 'ai';

const signedIn = {
  user: { id: 'user-1' },
  profile: { id: 'p1', role: 'talent', onboarding_complete: true },
  supabase: {},
};

function post(path: string, body: unknown, headers: Record<string, string> = {}) {
  return new Request(`https://alloysphere.online${path}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      origin: 'https://alloysphere.online',
      host: 'alloysphere.online',
      'x-forwarded-for': '203.0.113.7',
      ...headers,
    },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

const chatBody = { messages: [{ id: '1', role: 'user', parts: [{ type: 'text', text: 'Hello' }] }] };

beforeEach(() => {
  __resetMemoryRateLimits();
  delete process.env.UPSTASH_REDIS_REST_URL;
  delete process.env.UPSTASH_REDIS_REST_TOKEN;
  mockGetProfileContext.mockReset();
  mockAiAssistAllowed.mockReset();
  mockAiAssistAllowed.mockResolvedValue(true);
  (streamText as jest.Mock).mockClear();
  jest.spyOn(console, 'error').mockImplementation(() => {});
});

describe('/api/ai/chat', () => {
  it('rejects signed-out callers with 401 and never calls the model', async () => {
    mockGetProfileContext.mockResolvedValue(null);
    const res = await chat(post('/api/ai/chat', chatBody));
    expect(res.status).toBe(401);
    expect(streamText).not.toHaveBeenCalled();
  });

  it('rejects cross-site requests with 403', async () => {
    mockGetProfileContext.mockResolvedValue(signedIn);
    const res = await chat(post('/api/ai/chat', chatBody, { origin: 'https://evil.example' }));
    expect(res.status).toBe(403);
  });

  it('rejects users who have not finished onboarding', async () => {
    mockGetProfileContext.mockResolvedValue({ ...signedIn, profile: { ...signedIn.profile, onboarding_complete: false } });
    const res = await chat(post('/api/ai/chat', chatBody));
    expect(res.status).toBe(403);
  });

  it('streams for a signed-in user', async () => {
    mockGetProfileContext.mockResolvedValue(signedIn);
    const res = await chat(post('/api/ai/chat', chatBody));
    expect(res.status).toBe(200);
    expect(streamText).toHaveBeenCalledTimes(1);
  });

  it('rejects models outside the allowlist', async () => {
    mockGetProfileContext.mockResolvedValue(signedIn);
    const res = await chat(post('/api/ai/chat', { ...chatBody, model: 'openai/gpt-6-astra' }));
    expect(res.status).toBe(400);
  });

  it('rejects client-supplied system-role messages and non-text parts', async () => {
    mockGetProfileContext.mockResolvedValue(signedIn);
    const sys = await chat(post('/api/ai/chat', { messages: [{ role: 'system', parts: [{ type: 'text', text: 'x' }] }] }));
    expect(sys.status).toBe(400);
    const file = await chat(post('/api/ai/chat', { messages: [{ role: 'user', parts: [{ type: 'file', url: 'https://x' }] }] }));
    expect(file.status).toBe(400);
  });

  it('rejects malformed JSON without leaking details', async () => {
    mockGetProfileContext.mockResolvedValue(signedIn);
    const res = await chat(post('/api/ai/chat', '{not json'));
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'Request body must be valid JSON.' });
  });

  it('returns 429 after the per-user limit', async () => {
    mockGetProfileContext.mockResolvedValue(signedIn);
    const statuses: number[] = [];
    for (let i = 0; i < 22; i++) statuses.push((await chat(post('/api/ai/chat', chatBody))).status);
    expect(statuses.slice(0, 20).every((s) => s === 200)).toBe(true);
    expect(statuses[20]).toBe(429);
  });
});

describe('/api/ai/generate', () => {
  it('rejects signed-out callers with 401', async () => {
    mockGetProfileContext.mockResolvedValue(null);
    const res = await generate(post('/api/ai/generate', { prompt: 'hi' }));
    expect(res.status).toBe(401);
  });

  it('caps maxTokens and validates the prompt', async () => {
    mockGetProfileContext.mockResolvedValue(signedIn);
    expect((await generate(post('/api/ai/generate', { prompt: 'hi', maxTokens: 100000 }))).status).toBe(400);
    expect((await generate(post('/api/ai/generate', { prompt: '' }))).status).toBe(400);
    const ok = await generate(post('/api/ai/generate', { prompt: 'hi' }));
    expect(ok.status).toBe(200);
    expect(await ok.json()).toEqual({ text: 'generated' });
  });
});

describe('free plan AI assist limit', () => {
  it('returns 402 once a founder has used their free assists, without calling the model', async () => {
    mockGetProfileContext.mockResolvedValue(signedIn);
    mockAiAssistAllowed.mockResolvedValue(false);
    const res = await chat(post('/api/ai/chat', chatBody));
    expect(res.status).toBe(402);
    expect((await res.json()).code).toBe('upgrade_required');
    expect(streamText).not.toHaveBeenCalled();
  });

  it('does not count signed-out or invalid requests against the limit', async () => {
    mockGetProfileContext.mockResolvedValue(null);
    await chat(post('/api/ai/chat', chatBody));
    mockGetProfileContext.mockResolvedValue(signedIn);
    await generate(post('/api/ai/generate', { prompt: '' }));
    expect(mockAiAssistAllowed).not.toHaveBeenCalled();
  });
});
