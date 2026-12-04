import { checkEnv, validateServerEnv } from '@/lib/env';

const base = {
  NEXT_PUBLIC_SUPABASE_URL: 'https://abc.supabase.co',
  NEXT_PUBLIC_SUPABASE_ANON_KEY: 'anon',
  SUPABASE_SERVICE_ROLE_KEY: 'service',
  WEBHOOK_SECRET: 'x'.repeat(32),
};

describe('environment validation', () => {
  beforeEach(() => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  it('accepts a complete configuration', () => {
    const r = checkEnv({ ...base, UPSTASH_REDIS_REST_URL: 'https://r.example', UPSTASH_REDIS_REST_TOKEN: 't', RESEND_API_KEY: 'k' });
    expect(r.ok).toBe(true);
    expect(r.warnings).toHaveLength(0);
  });

  it('flags secrets exposed with NEXT_PUBLIC_ as fatal', () => {
    const r = checkEnv({ ...base, NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY: 'oops' });
    expect(r.leakedPublic).toContain('NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY');
    expect(r.fatal).toContain('NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY');
  });

  it('reports a weak webhook secret as invalid', () => {
    const r = checkEnv({ ...base, WEBHOOK_SECRET: 'alloy_secret' });
    expect(r.invalid).toContain('WEBHOOK_SECRET');
  });

  it('throws in production only for fatal problems', () => {
    expect(() => validateServerEnv({ NODE_ENV: 'production' })).toThrow(/NEXT_PUBLIC_SUPABASE_URL/);
    expect(() =>
      validateServerEnv({ NODE_ENV: 'production', NEXT_PUBLIC_SUPABASE_URL: base.NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY: 'a' }),
    ).not.toThrow();
  });

  it('never prints values', () => {
    const err = jest.spyOn(console, 'error');
    validateServerEnv({ ...base, WEBHOOK_SECRET: 'short-secret-value' });
    expect(JSON.stringify(err.mock.calls)).not.toContain('short-secret-value');
  });
});
