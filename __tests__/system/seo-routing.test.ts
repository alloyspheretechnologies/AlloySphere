jest.mock('next/server', () => {
  class MockNextRequest {
    url: string;
    nextUrl: {
      pathname: string;
      searchParams: URLSearchParams;
      clone: () => URL;
    };
    cookies: {
      has: () => boolean;
      getAll: () => unknown[];
      set: () => void;
    };
    constructor(url: string) {
      this.url = url;
      const parsedUrl = new URL(url);
      this.nextUrl = {
        pathname: parsedUrl.pathname,
        searchParams: parsedUrl.searchParams,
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
        headers: { get: (key: string) => (key === 'location' ? url.toString() : null) },
        cookies: { set: jest.fn() },
      })),
      next: jest.fn().mockImplementation(() => {
        const hdrs = new Map<string, string>();
        return {
          headers: {
            get: (k: string) => hdrs.get(k) ?? null,
            set: (k: string, v: string) => hdrs.set(k, v),
          },
          cookies: { set: () => {} },
        };
      }),
    },
  };
});

import { NextRequest } from 'next/server';
import { updateSession as middleware } from '@/lib/supabase/middleware';

jest.mock('@supabase/ssr', () => ({
  createServerClient: jest.fn().mockImplementation(() => ({
    auth: {
      getClaims: jest.fn().mockResolvedValue({ data: null, error: null }),
    },
  })),
}));

describe('SEO Public vs Protected Middleware Routing', () => {
  const createRequest = (pathname: string) =>
    new NextRequest(new URL(`https://alloysphere.online${pathname}`));

  it.each([
    '/',
    '/about',
    '/contact',
    '/discover',
    '/opportunities',
    '/opportunities/opp-1',
    '/insights',
    '/insights/how-early-stage-startups-build-execution-first-teams',
    '/startup/novagrid',
    '/startup/novagrid/journey',
    '/sitemap.xml',
    '/robots.txt',
  ])('allows crawler/unauthenticated access to public route %s', async (path) => {
    const res = await middleware(createRequest(path));
    expect(res.headers.get('location')).toBeNull();
    expect(res.headers.get('X-Robots-Tag')).toBeNull();
  });

  it.each([
    '/home',
    '/dashboard',
    '/workspace',
    '/workspace/tasks',
    '/admin',
    '/settings',
    '/messages',
    '/applications',
    '/investments',
    '/pitch-requests',
    '/feed',
    '/profile',
    '/investor/inv-1',
    '/startup',
    '/startup/create',
  ])('redirects unauthenticated requests for private route %s to /login', async (path) => {
    const res = await middleware(createRequest(path));
    expect(res.headers.get('location')).toContain('/login');
  });

  it('sets X-Robots-Tag: noindex, nofollow on /login and /api routes', async () => {
    const loginRes = await middleware(createRequest('/login'));
    expect(loginRes.headers.get('X-Robots-Tag')).toBe('noindex, nofollow');

    const apiRes = await middleware(createRequest('/api/health'));
    expect(apiRes.headers.get('X-Robots-Tag')).toBe('noindex, nofollow');
  });
});
