/** @jest-environment node */
const mockInsert = jest.fn();
jest.mock('@/lib/supabase/server', () => ({
  createSupabaseAdminClient: async () => ({
    from: () => ({
      insert: (row: unknown) => {
        mockInsert(row);
        return { select: () => ({ single: async () => ({ data: { id: 'c1', created_at: '2026-12-22T00:00:00Z' }, error: null }) }) };
      },
    }),
  }),
}));

import { POST } from '@/app/api/oauth/register/route';
import { __resetMemoryRateLimits } from '@/lib/security/rate-limit';

const register = (redirect_uris: string[], client_name = 'Cursor') =>
  POST(
    new Request('https://alloysphere.online/api/oauth/register', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ client_name, redirect_uris }),
    }),
  );

beforeEach(() => {
  __resetMemoryRateLimits();
  mockInsert.mockClear();
});

describe('POST /api/oauth/register', () => {
  it.each([
    ['Claude', ['https://claude.ai/api/mcp/auth_callback']],
    ['Grok', ['https://grok.com/connectors-oauth-exchange-code/']],
    ['Grok Bot', ['https://www.cursor.com/agents/mcp/oauth/callback', 'http://localhost:8787/callback']],
  ])('accepts the addresses %s registers', async (name, uris) => {
    const res = await register(uris, name);
    expect(res.status).toBe(201);
    expect((await res.json()).redirect_uris).toEqual(uris);
  });

  it('keeps web addresses and drops custom-scheme ones', async () => {
    const res = await register(['cursor://anysphere.cursor-mcp/oauth/callback', 'https://www.cursor.com/agents/mcp/oauth/callback']);
    expect(res.status).toBe(201);
    expect((await res.json()).redirect_uris).toEqual(['https://www.cursor.com/agents/mcp/oauth/callback']);
    expect(mockInsert.mock.calls[0][0].redirect_uris).toEqual(['https://www.cursor.com/agents/mcp/oauth/callback']);
  });

  it('refuses an app with no usable address', async () => {
    expect((await register(['cursor://x', 'http://evil.example/cb'])).status).toBe(400);
    expect(mockInsert).not.toHaveBeenCalled();
  });
});
