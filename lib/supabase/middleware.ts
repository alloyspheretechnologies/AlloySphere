import { createServerClient } from '@supabase/ssr';
import { type NextRequest, NextResponse } from 'next/server';
import { isAdmin } from '@/lib/admin/access';
import { supabaseCookieOptions } from './cookie-options';

/** Where to go after signing in. Holds an in-app path only. */
export const RETURN_COOKIE = 'after_login';

/** Where sign-in leads anyway, so there is nothing to remember. */
const NO_RETURN = ['/home', '/dashboard', '/onboarding'];

const PROTECTED_PREFIXES = [
  '/home',
  '/dashboard',
  '/workspace',
  '/onboarding',
  '/role-selection',
  '/profile',
  '/investments',
  '/feed',
  '/applications',
  '/settings',
  '/pitch-requests',
  '/shortlist',
  '/admin',
  '/investor',
  '/messages',
  '/startup/create',
  '/automation',
];

const NOINDEX_PREFIXES = [
  '/home',
  '/dashboard',
  '/workspace',
  '/onboarding',
  '/unsubscribe',
  '/role-selection',
  '/profile',
  '/investments',
  '/feed',
  '/applications',
  '/settings',
  '/pitch-requests',
  '/shortlist',
  '/admin',
  '/investor',
  '/messages',
  '/startup/create',
  '/login',
  '/api',
  '/join',
  '/automation',
];

const ONBOARDING_EXCLUDED_PREFIXES = [
  '/login',
  '/role-selection',
  '/onboarding',
  '/auth',
  '/api',
  '/about',
  '/contact',
  '/terms',
  '/privacy',
  '/unsubscribe',
  '/pricing',
  '/insights',
  '/discover',
  '/opportunities',
  '/jobs',
  '/startup',
  '/talent',
  '/cohort',
  '/join',
  '/sitemap.xml',
  '/robots.txt',
  '/opengraph-image',
  '/.well-known',
];

function applyNoIndexHeader(response: NextResponse, pathname: string): NextResponse {
  const shouldNoIndex =
    pathname === '/startup' ||
    NOINDEX_PREFIXES.some((prefix) => pathname.startsWith(prefix));

  if (shouldNoIndex && response.headers && typeof response.headers.set === 'function') {
    response.headers.set('X-Robots-Tag', 'noindex, nofollow');
  }
  return response;
}

export async function updateSession(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  // If a Supabase OAuth redirect lands on the root (e.g. missing callback URL in Supabase config)
  // catch the code and forward it to our callback route to properly finish auth.
  if (request.nextUrl.searchParams?.has('code') && !pathname.startsWith('/auth/callback')) {
    const callbackUrl = request.nextUrl.clone();
    callbackUrl.pathname = '/auth/callback';
    return NextResponse.redirect(callbackUrl);
  }

  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!.trim(),
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!.trim(),
    {
      cookieOptions: supabaseCookieOptions(),
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // Refresh the auth session and read the signed-in user's id.
  // getClaims() verifies the JWT locally when the project uses asymmetric
  // signing keys (falling back to the Auth server otherwise), so a signed-in
  // user's page views don't each cost a round trip to Supabase Auth.
  const { data: claimsData } = await supabase.auth.getClaims();
  const userId: string | null = claimsData?.claims?.sub ?? null;
  const userEmail: string | null = (claimsData?.claims?.email as string | undefined) ?? null;

  // Protected routes — redirect to login if not authenticated
  // Note: /startup (exact) and /startup/create are protected; /startup/[slug] and /startup/[slug]/journey are public.
  // Note: /role-selection is intentionally accessible unauthenticated for sign-up role picking.
  const isProtected =
    pathname === '/startup' ||
    PROTECTED_PREFIXES.filter((p) => p !== '/role-selection').some((path) =>
      pathname.startsWith(path)
    );

  if (isProtected && !userId) {
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    const response = NextResponse.redirect(url);
    // Links in emails, and connecting Claude or Codex, start on a page that needs
    // an account: come back to it after signing in (read in app/auth/callback).
    // Background prefetches of links are not visits.
    const prefetch = request.headers?.get('next-router-prefetch') || /prefetch/.test(request.headers?.get('sec-purpose') ?? request.headers?.get('purpose') ?? '');
    if (!prefetch && !NO_RETURN.some((p) => pathname.startsWith(p))) {
      response.cookies.set(RETURN_COOKIE, `${pathname}${request.nextUrl.search}`, {
        path: '/',
        maxAge: 30 * 60,
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
      });
    }
    return response;
  }

  // If user is authenticated, handle routing
  if (userId) {
    // If authenticated user visits /login, figure out where to send them
    if (pathname === '/login') {
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('role, onboarding_complete')
        .eq('user_id', userId)
        .maybeSingle();

      // A database hiccup must not bounce an onboarded user back into
      // onboarding: let the login page render and the user retry.
      if (profileError) {
        return applyNoIndexHeader(supabaseResponse, pathname);
      }

      if (profile?.onboarding_complete) {
        const url = request.nextUrl.clone();
        url.pathname = '/home';
        return NextResponse.redirect(url);
      }

      const hasSelectedRole =
        request.cookies.has('role_selected') ||
        (profile?.role && profile.role !== 'talent');
      const url = request.nextUrl.clone();
      url.pathname = hasSelectedRole ? '/onboarding' : '/role-selection';
      return NextResponse.redirect(url);
    }

    // For core app routes, enforce onboarding
    const isAppRoute =
      !ONBOARDING_EXCLUDED_PREFIXES.some((path) => pathname.startsWith(path)) &&
      pathname !== '/';

    if (isAppRoute) {
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('role, onboarding_complete')
        .eq('user_id', userId)
        .maybeSingle();

      // Only send people to onboarding when we know they haven't finished it.
      // On a transient database error, let the page load; it shows its own
      // error state instead of wrongly restarting onboarding.
      if (!profileError && !profile?.onboarding_complete) {
        const hasSelectedRole =
          request.cookies.has('role_selected') ||
          (profile?.role && profile.role !== 'talent');

        const url = request.nextUrl.clone();
        url.pathname = hasSelectedRole ? '/onboarding' : '/role-selection';
        return NextResponse.redirect(url);
      }

      // Defence in depth: admin pages also check the role server-side, but
      // non-admins are turned away here before any admin code runs.
      if (pathname.startsWith('/admin') && !isAdmin(profile?.role, userEmail)) {
        const url = request.nextUrl.clone();
        url.pathname = '/home';
        return NextResponse.redirect(url);
      }
    }
  }

  return applyNoIndexHeader(supabaseResponse, pathname);
}
