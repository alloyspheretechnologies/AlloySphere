/**
 * @jest-environment node
 *
 * Every route that spends AI credits goes through this guard.
 */
const mockGetProfileContext = jest.fn();
jest.mock('@/lib/security/auth', () => ({ getProfileContext: () => mockGetProfileContext() }));

import { guardAiRequest } from '@/lib/ai/guard';
import { __resetMemoryRateLimits } from '@/lib/security/rate-limit';

const signedIn = { user: { id: 'user-1' }, profile: { id: 'p1', role: 'talent', onboarding_complete: true }, supabase: {} };
const call = async (origin = 'https://alloysphere.online') => {
  const result = await guardAiRequest(
    new Request('https://alloysphere.online/api/automation/pitch-report', {
      method: 'POST',
      headers: { origin, host: 'alloysphere.online', 'x-forwarded-for': '203.0.113.7' },
    }),
  );
  return 'response' in result ? result.response.status : 'ok';
};

beforeEach(() => {
  __resetMemoryRateLimits();
  delete process.env.UPSTASH_REDIS_REST_URL;
  delete process.env.UPSTASH_REDIS_REST_TOKEN;
  mockGetProfileContext.mockReset().mockResolvedValue(signedIn);
});

describe('guardAiRequest', () => {
  it('lets a signed-in person through', async () => expect(await call()).toBe('ok'));
  it('refuses other sites', async () => expect(await call('https://evil.example')).toBe(403));
  it('refuses visitors', async () => {
    mockGetProfileContext.mockResolvedValue(null);
    expect(await call()).toBe(401);
  });
  it('refuses unfinished accounts', async () => {
    mockGetProfileContext.mockResolvedValue({ ...signedIn, profile: { ...signedIn.profile, onboarding_complete: false } });
    expect(await call()).toBe(403);
  });
  it('stops after 20 requests in 10 minutes', async () => {
    for (let i = 0; i < 20; i++) expect(await call()).toBe('ok');
    expect(await call()).toBe(429);
  });
});
