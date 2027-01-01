/** @jest-environment node */
const ID = 'ac000000-0000-0000-0000-000000000001';
const APPLICANT = 'a9000000-0000-0000-0000-0000000000a1';
let mockRow: Record<string, unknown> | null;
let mockRpcError: { code: string; message: string } | null;
const mockUpdate = jest.fn();
const mockRpc = jest.fn();
jest.mock('@/lib/security/auth', () => ({
  getProfileContext: async () => ({
    user: { id: 'auth-1' },
    profile: { id: 'p-1', role: 'founder', onboarding_complete: true },
    supabase: {
      from: () => ({
        select: () => ({ eq: () => ({ eq: () => ({ maybeSingle: async () => ({ data: mockRow, error: null }) }) }) }),
        update: (v: unknown) => { mockUpdate(v); return { eq: async () => ({ error: null }) }; },
      }),
      rpc: async (...args: unknown[]) => { mockRpc(...args); return { data: { ok: 1 }, error: mockRpcError }; },
    },
  }),
}));
const mockVerify = jest.fn();
jest.mock('@/lib/supabase/server', () => ({ createSupabaseAdminClient: async () => ({}) }));
jest.mock('@/lib/mcp/oauth', () => ({ ...jest.requireActual('@/lib/mcp/oauth'), verifyAccessToken: (...a: unknown[]) => mockVerify(...a) }));

import { POST } from '@/app/api/automation/actions/[id]/route';
import { POST as mcp } from '@/app/api/mcp/route';
import { __resetMemoryRateLimits } from '@/lib/security/rate-limit';

const send = (body: unknown, origin = 'https://alloysphere.online') =>
  POST(
    new Request(`https://alloysphere.online/api/automation/actions/${ID}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin, host: 'alloysphere.online' },
      body: JSON.stringify(body),
    }),
    { params: Promise.resolve({ id: ID }) },
  );

beforeEach(() => {
  __resetMemoryRateLimits();
  jest.clearAllMocks();
  mockRpcError = null;
  mockRow = { id: ID, kind: 'application_decision', status: 'pending', payload: { application_id: APPLICANT, status: 'interview', note: 'Hi', applicant_name: 'Bob' } };
});

describe('POST /api/automation/actions/[id]', () => {
  it('refuses other sites', async () => {
    expect((await send({ decision: 'approve' }, 'https://evil.example')).status).toBe(403);
    expect(mockRpc).not.toHaveBeenCalled();
  });
  it('saves edits, but not to who the draft is about', async () => {
    const res = await send({ decision: 'approve', payload: { note: 'See you Friday', application_id: ID, applicant_name: 'Eve' } });
    expect(res.status).toBe(200);
    expect(mockUpdate.mock.calls[0][0].payload).toMatchObject({ note: 'See you Friday', application_id: APPLICANT, applicant_name: 'Bob' });
    expect(mockRpc).toHaveBeenCalledWith('approve_ai_action', { p_id: ID });
  });
  it('explains an invalid edit and sends nothing', async () => {
    const res = await send({ decision: 'approve', payload: { status: 'hired' } });
    expect(res.status).toBe(400);
    expect(mockRpc).not.toHaveBeenCalled();
  });
  it('rejects without carrying anything out', async () => {
    expect((await send({ decision: 'reject' })).status).toBe(200);
    expect(mockRpc).not.toHaveBeenCalled();
  });
  it('shows database limits, and hides other database errors', async () => {
    mockRpcError = { code: 'P0001', message: 'You have 5 intro requests waiting' };
    let res = await send({ decision: 'approve' });
    expect([res.status, (await res.json()).error]).toEqual([409, 'You have 5 intro requests waiting']);
    mockRpcError = { code: 'XX000', message: 'secret detail' };
    jest.spyOn(console, 'error').mockImplementation(() => {});
    res = await send({ decision: 'approve' });
    expect(res.status).toBe(500);
    expect((await res.json()).error).not.toContain('secret');
  });
  it('will not decide twice', async () => {
    mockRow = { ...mockRow, status: 'approved' };
    expect((await send({ decision: 'approve' })).status).toBe(409);
  });
});

describe('/api/mcp', () => {
  const call = (auth?: string) =>
    mcp(new Request('https://alloysphere.online/api/mcp', {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', ...(auth ? { authorization: auth } : {}) },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} }),
    }));
  it('tells an app without a token where to sign in', async () => {
    const res = await call();
    expect(res.status).toBe(401);
    expect(res.headers.get('www-authenticate')).toContain('/.well-known/oauth-protected-resource/api/mcp');
    expect(mockVerify).not.toHaveBeenCalled();
  });
  it('refuses a bad token, and serves tools for a good one', async () => {
    mockVerify.mockResolvedValue(null);
    const bad = await call('Bearer nope');
    expect(bad.headers.get('www-authenticate')).toContain('invalid_token');
    mockVerify.mockResolvedValue({ id: 'c', role: 'founder', profileId: 'p-1', clientId: 'x', clientName: 'Claude' });
    expect((await call('Bearer good')).status).toBe(200);
  });
  it('gives each role its own tools', async () => {
    const names = async (role: string) => {
      mockVerify.mockResolvedValue({ id: 'c', role, profileId: 'p-1', clientId: 'x', clientName: 'Claude' });
      const text = await (await call('Bearer good')).text();
      return [...text.matchAll(/"name":"([a-z_]+)"/g)].map((m) => m[1]).sort();
    };
    expect(await names('founder')).toEqual([
      'draft_applicant_decision', 'draft_investor_pitch', 'draft_profile_edit', 'draft_role', 'draft_role_edit', 'draft_role_removal', 'draft_startup_edit',
      'draft_update', 'draft_update_edit', 'draft_update_removal', 'find_investors', 'get_my_profile', 'get_startup', 'list_applicants', 'list_drafts',
      'list_roles', 'list_updates', 'withdraw_draft',
    ]);
    expect(await names('talent')).toEqual(['draft_application', 'draft_profile_edit', 'find_roles', 'get_my_profile', 'list_drafts', 'read_role', 'withdraw_draft']);
    expect(await names('investor')).toEqual(['draft_profile_edit', 'find_startups', 'get_my_thesis', 'list_drafts', 'list_pitches', 'read_document', 'read_startup', 'save_pitch_report', 'withdraw_draft']);
  });
  it('does not hold a stream open for changes it never sends', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    mockVerify.mockResolvedValue({ id: 'c', role: 'founder', profileId: 'p-1', clientId: 'x', clientName: 'Claude' });
    const res = await mcp(new Request('https://alloysphere.online/api/mcp', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json, text/event-stream',
        authorization: 'Bearer good',
        'mcp-protocol-version': '2026-07-28',
        'mcp-method': 'subscriptions/listen',
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'subscriptions/listen',
        params: {
          notifications: { toolsListChanged: true },
          _meta: {
            'io.modelcontextprotocol/protocolVersion': '2026-07-28',
            'io.modelcontextprotocol/clientInfo': { name: 'test', version: '1' },
            'io.modelcontextprotocol/clientCapabilities': {},
          },
        },
      }),
    }));
    const reader = res.body!.getReader();
    const read = async () => {
      let text = '';
      for (let part = await reader.read(); !part.done; part = await reader.read()) text += new TextDecoder().decode(part.value);
      return text;
    };
    let timer: NodeJS.Timeout;
    const body = await Promise.race([read(), new Promise<string>((r) => { timer = setTimeout(() => r('still open'), 1000); })]);
    clearTimeout(timer!);
    await reader.cancel();
    expect(body).toContain('Subscription limit reached');
  });
});
