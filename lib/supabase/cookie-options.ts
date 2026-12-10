/**
 * Options for the Supabase session cookies (merged over @supabase/ssr's
 * defaults: path "/", SameSite=Lax, 400-day max age).
 *
 * - Secure on HTTPS, so the session never travels over plain HTTP.
 * - SameSite=Lax blocks the cookie on cross-site POSTs; API routes also
 *   check Origin (lib/security/http.ts isSameOrigin) against CSRF.
 * - Not HttpOnly: the browser Supabase client must read the session to call
 *   the database directly. Row Level Security plus the strict CSP in
 *   next.config.ts are what protect it from injected scripts.
 */
export function supabaseCookieOptions() {
  const https =
    typeof window !== 'undefined'
      ? window.location.protocol === 'https:'
      : process.env.NODE_ENV === 'production';
  return { path: '/', sameSite: 'lax' as const, secure: https };
}
