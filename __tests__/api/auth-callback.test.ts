/**
 * @jest-environment node
 *
 * The pre-sign-in role choice arrives in a client-controlled cookie. Before the
 * fix, setting pending_role=admin in the browser made the account an admin.
 */
let mockCookieRole: string | undefined;
let mockReturnTo: string | undefined;
jest.mock('next/headers', () => ({
  cookies: async () => ({ get: (name: string) => {
    const value = name === 'pending_role' ? mockCookieRole : name === 'after_login' ? mockReturnTo : undefined;
    return value ? { value } : undefined;
  } }),
}));

const mockUpdate = jest.fn();
let mockProfile: { role: string; onboarding_complete: boolean } = { role: 'talent', onboarding_complete: false };
jest.mock('@/lib/supabase/server', () => ({
  createSupabaseServerClient: async () => ({
    auth: {
      exchangeCodeForSession: async () => ({ error: null }),
      getUser: async () => ({ data: { user: { id: 'auth-1' } } }),
    },
    from: () => ({
      select: () => ({ eq: () => ({ single: async () => ({ data: mockProfile }) }) }),
      update: (values: Record<string, unknown>) => {
        mockUpdate(values);
        return { eq: () => ({ select: () => ({ single: async () => ({ data: { ...mockProfile, ...values } }) }) }) };
      },
    }),
  }),
}));

import { GET } from '@/app/auth/callback/route';
import { __resetMemoryRateLimits } from '@/lib/security/rate-limit';

const call = (qs = 'code=abc') => GET(new Request(`https://alloysphere.online/auth/callback?${qs}`, { headers: { 'x-forwarded-for': '198.51.100.1' } }));

beforeEach(() => {
  __resetMemoryRateLimits();
  mockUpdate.mockClear();
  mockProfile = { role: 'talent', onboarding_complete: false };
});

it('ignores pending_role=admin', async () => {
  mockCookieRole = 'admin';
  const res = await call();
  expect(mockUpdate).not.toHaveBeenCalled();
  expect(new URL(res.headers.get('location')!).pathname).toBe('/role-selection');
});

it('applies a valid self-service role for a new account', async () => {
  mockCookieRole = 'founder';
  const res = await call();
  expect(mockUpdate).toHaveBeenCalledWith({ role: 'founder' });
  expect(new URL(res.headers.get('location')!).pathname).toBe('/onboarding');
});

it('does not change the role of an onboarded account', async () => {
  mockCookieRole = 'investor';
  mockProfile = { role: 'founder', onboarding_complete: true };
  const res = await call();
  expect(mockUpdate).not.toHaveBeenCalled();
  expect(new URL(res.headers.get('location')!).pathname).toBe('/home');
});

it('redirects failed sign-ins to login on the same origin', async () => {
  mockCookieRole = undefined;
  const res = await call('next=//evil.example');
  expect(res.headers.get('location')).toBe('https://alloysphere.online/login?error=auth_callback_error');
});

it('rate limits repeated callback hits per IP', async () => {
  mockCookieRole = undefined;
  let last: Response | undefined;
  for (let i = 0; i < 31; i++) last = await call('x=1');
  expect(last!.headers.get('location')).toContain('error=too_many_attempts');
});

describe('return to the connector question', () => {
  beforeEach(() => {
    mockCookieRole = undefined;
    mockProfile = { role: 'founder', onboarding_complete: true };
  });
  afterEach(() => { mockReturnTo = undefined; });
  it('goes back to the consent page after signing in', async () => {
    mockReturnTo = '/automation/connect?request=1';
    const res = await call();
    expect(res.headers.get('location')).toBe('https://alloysphere.online/automation/connect?request=1');
    expect(res.headers.get('set-cookie')).toContain('after_login=;');
  });
  it('goes back to a page opened from an email', async () => {
    mockReturnTo = '/workspace/tasks';
    expect((await call()).headers.get('location')).toBe('https://alloysphere.online/workspace/tasks');
  });
  it.each(['//evil.example', 'https://evil.example/automation/connect', '/\\evil.example'])('ignores %s', async (path) => {
    mockReturnTo = path;
    expect((await call()).headers.get('location')).toBe('https://alloysphere.online/home');
  });
});
