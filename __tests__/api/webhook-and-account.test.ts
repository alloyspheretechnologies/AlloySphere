/**
 * @jest-environment node
 */
const mockSend = jest.fn().mockResolvedValue({ data: {}, error: null });
jest.mock('@/lib/services/email.service', () => ({
  emailService: {
    sendMessageEmail: (...a: unknown[]) => mockSend('message', ...a),
    sendConnectionEmail: (...a: unknown[]) => mockSend('connection', ...a),
    sendApplicationEmail: (...a: unknown[]) => mockSend('application', ...a),
    sendNotificationEmail: (...a: unknown[]) => mockSend('notification', ...a),
  },
}));

const mockDeleteUser = jest.fn().mockResolvedValue({ error: null });
jest.mock('@/lib/supabase/server', () => ({
  createSupabaseAdminClient: async () => ({
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { user_id: 'auth-1' } }) }) }) }),
    auth: {
      admin: {
        getUserById: async () => ({ data: { user: { email: 'user@example.test' } } }),
        deleteUser: mockDeleteUser,
      },
    },
  }),
}));

const mockGetAuthContext = jest.fn();
jest.mock('@/lib/security/auth', () => ({ getAuthContext: () => mockGetAuthContext() }));

import { POST as webhook } from '@/app/api/webhooks/notifications/route';
import { POST as deleteAccount } from '@/app/api/auth/delete-account/route';
import { __resetMemoryRateLimits } from '@/lib/security/rate-limit';

const SECRET = 'test-webhook-secret-0123456789abcdef';
const payload = {
  type: 'INSERT',
  table: 'notifications',
  record: {
    user_id: '11111111-1111-1111-1111-111111111111',
    type: 'startup_liked',
    title: 'Someone liked your startup',
    body: 'hi',
    data: { link: '//evil.example/phish' },
  },
};

function hook(auth?: string, body: unknown = payload) {
  return new Request('https://alloysphere.online/api/webhooks/notifications', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(auth ? { authorization: auth } : {}) },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  __resetMemoryRateLimits();
  mockSend.mockClear();
  mockDeleteUser.mockClear();
  jest.spyOn(console, 'error').mockImplementation(() => {});
  process.env.NEXT_PUBLIC_SITE_URL = 'https://alloysphere.online';
});

describe('notification webhook', () => {
  it('fails closed when no secret is configured (old code accepted "alloy_secret")', async () => {
    delete process.env.WEBHOOK_SECRET;
    expect((await webhook(hook('Bearer alloy_secret'))).status).toBe(401);
    expect(mockSend).not.toHaveBeenCalled();
  });

  it('rejects a wrong secret', async () => {
    process.env.WEBHOOK_SECRET = SECRET;
    expect((await webhook(hook('Bearer wrong'))).status).toBe(401);
    expect((await webhook(hook())).status).toBe(401);
  });

  it('accepts the right secret and drops off-site links', async () => {
    process.env.WEBHOOK_SECRET = SECRET;
    const res = await webhook(hook(`Bearer ${SECRET}`));
    expect(res.status).toBe(200);
    expect(mockSend).toHaveBeenCalledTimes(1);
    const [, , , , link] = mockSend.mock.calls[0];
    expect(link).toBeUndefined();
  });

  it('builds on-site links from relative paths only', async () => {
    process.env.WEBHOOK_SECRET = SECRET;
    await webhook(hook(`Bearer ${SECRET}`, { ...payload, record: { ...payload.record, data: { link: '/pitch-requests' } } }));
    expect(mockSend.mock.calls[0][4]).toBe('https://alloysphere.online/pitch-requests');
  });

  it('rejects malformed payloads', async () => {
    process.env.WEBHOOK_SECRET = SECRET;
    const res = await webhook(hook(`Bearer ${SECRET}`, { type: 'INSERT', table: 'notifications', record: { user_id: 'not-a-uuid' } }));
    expect(res.status).toBe(400);
  });
});

describe('delete account', () => {
  const del = (origin = 'https://alloysphere.online') =>
    new Request('https://alloysphere.online/api/auth/delete-account', {
      method: 'POST',
      headers: { origin, host: 'alloysphere.online' },
    });

  it('requires a session', async () => {
    mockGetAuthContext.mockResolvedValue(null);
    expect((await deleteAccount(del())).status).toBe(401);
    expect(mockDeleteUser).not.toHaveBeenCalled();
  });

  it('blocks cross-site requests (CSRF)', async () => {
    mockGetAuthContext.mockResolvedValue({ user: { id: 'auth-1' }, supabase: { auth: { signOut: jest.fn() } } });
    expect((await deleteAccount(del('https://evil.example'))).status).toBe(403);
    expect(mockDeleteUser).not.toHaveBeenCalled();
  });

  it('deletes only the caller', async () => {
    mockGetAuthContext.mockResolvedValue({ user: { id: 'auth-1' }, supabase: { auth: { signOut: jest.fn() } } });
    expect((await deleteAccount(del())).status).toBe(200);
    expect(mockDeleteUser).toHaveBeenCalledWith('auth-1');
  });

  it('hides internal errors', async () => {
    mockGetAuthContext.mockResolvedValue({ user: { id: 'auth-2' }, supabase: { auth: { signOut: jest.fn() } } });
    mockDeleteUser.mockResolvedValueOnce({ error: { message: 'relation "auth.users" constraint xyz' } });
    const res = await deleteAccount(del());
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain('constraint');
  });
});
