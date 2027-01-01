/**
 * @jest-environment node
 */
const mockSend = jest.fn().mockResolvedValue({ id: 'em_1', error: null });
jest.mock('@/lib/services/email.service', () => ({
  sendEmail: (...a: unknown[]) => mockSend(...a),
  composeNotificationEmail: (recipient: { email: string }, plan: { ctaPath: string; subject: string }) => ({
    to: recipient.email,
    subject: plan.subject,
    ctaPath: plan.ctaPath,
  }),
}));

const mockResolve = jest.fn();
const mockClaim = jest.fn().mockResolvedValue(true);
const mockFinish = jest.fn().mockResolvedValue(undefined);
jest.mock('@/lib/email/recipients', () => {
  const actual = jest.requireActual('@/lib/email/recipients');
  return {
    allowsCategory: actual.allowsCategory,
    DEFAULT_PREFERENCES: actual.DEFAULT_PREFERENCES,
    resolveRecipient: (...a: unknown[]) => mockResolve(...a),
    claimEmail: (...a: unknown[]) => mockClaim(...a),
    finishEmail: (...a: unknown[]) => mockFinish(...a),
  };
});

const mockList = jest.fn().mockResolvedValue({ data: [], error: null });
const mockRemove = jest.fn().mockResolvedValue({ error: null });
const mockDeleteUser = jest.fn().mockResolvedValue({ error: null });
jest.mock('@/lib/supabase/server', () => ({
  createSupabaseAdminClient: async () => ({
    auth: { admin: { deleteUser: mockDeleteUser } },
    // Startups the person owns.
    from: () => ({ select: () => ({ eq: async () => ({ data: [{ id: 's-1' }], error: null }) }) }),
    storage: {
      from: (bucket: string) => ({
        list: (folder: string) => mockList(bucket, folder),
        remove: (paths: string[]) => mockRemove(bucket, paths),
      }),
    },
  }),
}));

const mockGetAuthContext = jest.fn();
jest.mock('@/lib/security/auth', () => ({ getAuthContext: () => mockGetAuthContext() }));

import { POST as webhook } from '@/app/api/webhooks/notifications/route';
import { POST as deleteAccount } from '@/app/api/auth/delete-account/route';
import { __resetMemoryRateLimits } from '@/lib/security/rate-limit';
import { DEFAULT_PREFERENCES } from '@/lib/email/recipients';

const SECRET = 'test-webhook-secret-0123456789abcdef';
const PROFILE = '11111111-1111-1111-1111-111111111111';
const payload = {
  type: 'INSERT',
  table: 'notifications',
  record: {
    id: '22222222-2222-2222-2222-222222222222',
    user_id: PROFILE,
    type: 'startup_liked',
    title: 'Someone liked your startup',
    body: 'hi',
    data: { link: '//evil.example/phish', startup_id: '33333333-3333-3333-3333-333333333333' },
  },
};

function hook(auth?: string, body: unknown = payload) {
  return new Request('https://alloysphere.online/api/webhooks/notifications', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(auth ? { authorization: auth } : {}) },
    body: JSON.stringify(body),
  });
}

const recipient = (prefs: Partial<typeof DEFAULT_PREFERENCES> = {}) => ({
  profileId: PROFILE,
  name: 'Asha Rao',
  email: 'user@example.test',
  prefs: { ...DEFAULT_PREFERENCES, unsubscribe_token: 'tok', ...prefs },
});

beforeEach(() => {
  __resetMemoryRateLimits();
  mockSend.mockClear().mockResolvedValue({ id: 'em_1', error: null });
  mockClaim.mockClear().mockResolvedValue(true);
  mockFinish.mockClear();
  mockResolve.mockReset().mockResolvedValue(recipient());
  mockDeleteUser.mockClear();
  mockList.mockReset().mockResolvedValue({ data: [], error: null });
  mockRemove.mockReset().mockResolvedValue({ error: null });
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

  it('accepts the right secret, sends once and drops off-site links', async () => {
    process.env.WEBHOOK_SECRET = SECRET;
    const res = await webhook(hook(`Bearer ${SECRET}`));
    expect(res.status).toBe(200);
    expect(mockSend).toHaveBeenCalledTimes(1);
    expect(mockSend.mock.calls[0][0].ctaPath).toBe('/startup');
    expect(mockFinish).toHaveBeenCalledWith(expect.anything(), expect.any(String), { status: 'sent', providerId: 'em_1' });
  });

  it('keeps on-site links to pages that exist', async () => {
    process.env.WEBHOOK_SECRET = SECRET;
    await webhook(hook(`Bearer ${SECRET}`, { ...payload, record: { ...payload.record, type: 'pitch_request_received', data: { link: '/pitch-requests' } } }));
    expect(mockSend.mock.calls[0][0].ctaPath).toBe('/pitch-requests');
  });

  it('respects the category switch', async () => {
    process.env.WEBHOOK_SECRET = SECRET;
    mockResolve.mockResolvedValue(recipient({ email_network: false }));
    const res = await webhook(hook(`Bearer ${SECRET}`));
    expect(await res.json()).toEqual({ skipped: 'preference_off' });
    expect(mockClaim).not.toHaveBeenCalled();
    expect(mockSend).not.toHaveBeenCalled();
  });

  it('respects the master switch, even for welcome emails', async () => {
    process.env.WEBHOOK_SECRET = SECRET;
    mockResolve.mockResolvedValue(recipient({ email_enabled: false }));
    await webhook(hook(`Bearer ${SECRET}`, { ...payload, record: { ...payload.record, type: 'welcome' } }));
    expect(mockSend).not.toHaveBeenCalled();
  });

  it('skips duplicates already claimed', async () => {
    process.env.WEBHOOK_SECRET = SECRET;
    mockClaim.mockResolvedValue(false);
    const res = await webhook(hook(`Bearer ${SECRET}`));
    expect(await res.json()).toEqual({ skipped: 'duplicate' });
    expect(mockSend).not.toHaveBeenCalled();
  });

  it('skips people without a confirmed address', async () => {
    process.env.WEBHOOK_SECRET = SECRET;
    mockResolve.mockResolvedValue(null);
    expect(await (await webhook(hook(`Bearer ${SECRET}`))).json()).toEqual({ skipped: 'no_recipient' });
  });

  it('releases the claim and reports 502 when the provider fails', async () => {
    process.env.WEBHOOK_SECRET = SECRET;
    mockSend.mockResolvedValue({ id: null, error: 'validation_error: bad from' });
    const res = await webhook(hook(`Bearer ${SECRET}`));
    expect(res.status).toBe(502);
    expect(mockFinish).toHaveBeenCalledWith(expect.anything(), expect.any(String), { status: 'failed', error: 'validation_error: bad from' });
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

  it('removes the uploaded files, nested data room files included, after the account', async () => {
    mockGetAuthContext.mockResolvedValue({ user: { id: 'auth-3' }, supabase: { auth: { signOut: jest.fn() } } });
    mockList.mockImplementation(async (bucket: string, folder: string) => {
      if (bucket === 'avatars') return { data: [{ name: 'me.png', id: 'f1' }], error: null };
      if (bucket === 'startup_documents' && folder === 'auth-3') return { data: [{ name: 's-1', id: null }], error: null };
      if (bucket === 'startup_documents') return { data: [{ name: 'deck.pdf', id: 'f2' }], error: null };
      if (bucket === 'startup-logos' && folder === 's-1') return { data: [{ name: 'logo.jpg', id: 'f3' }], error: null };
      return { data: [], error: null };
    });
    mockRemove.mockImplementation(async () => {
      expect(mockDeleteUser).toHaveBeenCalled();
      return { error: null };
    });
    const res = await deleteAccount(new Request('https://alloysphere.online/api/auth/delete-account', { method: 'POST', headers: { origin: 'https://alloysphere.online' } }));
    expect(res.status).toBe(200);
    expect(mockRemove).toHaveBeenCalledWith('avatars', ['auth-3/me.png']);
    expect(mockRemove).toHaveBeenCalledWith('startup_documents', ['auth-3/s-1/deck.pdf']);
    expect(mockRemove).toHaveBeenCalledWith('startup-logos', ['s-1/logo.jpg']);
  });

  it('hides internal errors', async () => {
    mockGetAuthContext.mockResolvedValue({ user: { id: 'auth-2' }, supabase: { auth: { signOut: jest.fn() } } });
    mockList.mockResolvedValue({ data: [{ name: 'a.png', id: 'f' }], error: null });
    mockDeleteUser.mockResolvedValueOnce({ error: { message: 'relation "auth.users" constraint xyz' } });
    const res = await deleteAccount(del());
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain('constraint');
  });
});
