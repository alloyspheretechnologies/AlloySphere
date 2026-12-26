/**
 * System Test: Routing
 * 
 * Verifies that the platform's core routes and middleware logic
 * correctly handle authentication, onboarding, and role states.
 */
jest.mock('next/server', () => {
  class MockNextRequest {
    url: string;
    nextUrl: any;
    cookies: any;
    constructor(url: string) {
      this.url = url;
      const parsedUrl = new URL(url);
      this.nextUrl = {
        pathname: parsedUrl.pathname,
        searchParams: parsedUrl.searchParams,
        search: parsedUrl.search,
        clone: () => new URL(url),
      };
      this.cookies = {
        has: () => false,
        getAll: () => [],
        set: () => {},
      };
    }
  }

  return {
    NextRequest: MockNextRequest,
    NextResponse: {
      redirect: jest.fn().mockImplementation((url: URL) => ({
        headers: { get: (key: string) => key === 'location' ? url.toString() : null },
        cookies: { set: jest.fn() },
      })),
      next: jest.fn().mockImplementation((args) => ({
        headers: { get: () => null },
        cookies: { set: () => {} },
      })),
    },
  };
});

import { NextRequest } from 'next/server';
import { updateSession as middleware } from '@/lib/supabase/middleware';
import { createServerClient } from '@supabase/ssr';

// Mock Supabase SSR
jest.mock('@supabase/ssr', () => ({
  createServerClient: jest.fn().mockImplementation(() => ({
    auth: {
      getClaims: jest.fn().mockResolvedValue({
        data: { claims: { sub: 'auth-123' } },
        error: null,
      }),
    },
    from: jest.fn().mockReturnValue({
      select: jest.fn().mockReturnValue({
        eq: jest.fn().mockReturnValue({
          maybeSingle: jest.fn().mockResolvedValue({
            data: { role: 'founder', onboarding_complete: true },
            error: null,
          }),
        }),
      }),
    }),
  })),
}));

describe('System Routing & Middleware', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  const createRequest = (pathname: string) => {
    return new NextRequest(new URL(`http://localhost${pathname}`));
  };

  it('should redirect unauthenticated users to /login for protected routes', async () => {
    // Override the mock for this specific test
    (createServerClient as jest.Mock).mockImplementationOnce(() => ({
      auth: {
        getClaims: jest.fn().mockResolvedValue({ data: null, error: null }),
      },
    }));

    const req = createRequest('/dashboard');
    const res = await middleware(req);
    
    expect(res.headers.get('location')).toContain('/login');
  });

  it('should allow unauthenticated access to public routes', async () => {
    (createServerClient as jest.Mock).mockImplementationOnce(() => ({
      auth: {
        getClaims: jest.fn().mockResolvedValue({ data: null, error: null }),
      },
    }));

    const req = createRequest('/login');
    const res = await middleware(req);
    
    // Should not redirect
    expect(res.headers.get('location')).toBeNull();
  });

  it('should redirect onboarded users from /login to /home', async () => {
    const req = createRequest('/login');
    const res = await middleware(req);
    
    expect(new URL(res.headers.get('location')!).pathname).toBe('/home');
  });

  it('should keep non-admin users out of /admin (server-side, not just UI)', async () => {
    const req = createRequest('/admin');
    const res = await middleware(req);

    expect(new URL(res.headers.get('location')!).pathname).toBe('/home');
  });

  it('should let admins reach /admin', async () => {
    (createServerClient as jest.Mock).mockImplementationOnce(() => ({
      auth: {
        getClaims: jest.fn().mockResolvedValue({ data: { claims: { sub: 'auth-admin' } }, error: null }),
      },
      from: jest.fn().mockReturnValue({
        select: jest.fn().mockReturnValue({
          eq: jest.fn().mockReturnValue({
            maybeSingle: jest.fn().mockResolvedValue({ data: { role: 'admin', onboarding_complete: true }, error: null }),
          }),
        }),
      }),
    }));

    const req = createRequest('/admin');
    const res = await middleware(req);

    expect(res.headers.get('location')).toBeNull();
  });

  it('should not send a signed-in user to onboarding when the profile lookup fails', async () => {
    (createServerClient as jest.Mock).mockImplementationOnce(() => ({
      auth: {
        getClaims: jest.fn().mockResolvedValue({ data: { claims: { sub: 'auth-123' } }, error: null }),
      },
      from: jest.fn().mockReturnValue({
        select: jest.fn().mockReturnValue({
          eq: jest.fn().mockReturnValue({
            maybeSingle: jest.fn().mockResolvedValue({ data: null, error: { message: 'timeout' } }),
          }),
        }),
      }),
    }));

    const res = await middleware(createRequest('/home'));
    expect(res.headers.get('location')).toBeNull();
  });

  it('should send a signed-in user without a finished profile to role selection', async () => {
    (createServerClient as jest.Mock).mockImplementationOnce(() => ({
      auth: {
        getClaims: jest.fn().mockResolvedValue({ data: { claims: { sub: 'auth-123' } }, error: null }),
      },
      from: jest.fn().mockReturnValue({
        select: jest.fn().mockReturnValue({
          eq: jest.fn().mockReturnValue({
            maybeSingle: jest.fn().mockResolvedValue({ data: null, error: null }),
          }),
        }),
      }),
    }));

    const res = await middleware(createRequest('/home'));
    expect(new URL(res.headers.get('location')!).pathname).toBe('/role-selection');
  });

  it('remembers where a signed-out visitor was going, but not background prefetches', async () => {
    const setCookie = jest.fn();
    const { NextResponse } = jest.requireMock('next/server');
    const signedOut = () => ({ auth: { getClaims: jest.fn().mockResolvedValue({ data: null, error: null }) } });
    const visit = async (path: string, headers?: Record<string, string>) => {
      setCookie.mockClear();
      (createServerClient as jest.Mock).mockImplementationOnce(signedOut);
      NextResponse.redirect.mockImplementationOnce((url: URL) => ({
        headers: { get: (k: string) => (k === 'location' ? url.toString() : null) },
        cookies: { set: setCookie },
      }));
      const req = createRequest(path);
      if (headers) Object.assign(req, { headers: { get: (k: string) => headers[k] ?? null } });
      const res = await middleware(req);
      expect(new URL(res.headers.get('location')!).pathname).toBe('/login');
    };
    await visit('/workspace/tasks');
    expect(setCookie).toHaveBeenCalledWith('after_login', '/workspace/tasks', expect.anything());
    await visit('/workspace/tasks', { 'next-router-prefetch': '1' });
    expect(setCookie).not.toHaveBeenCalled();
    await visit('/home');
    expect(setCookie).not.toHaveBeenCalled();
  });
});
