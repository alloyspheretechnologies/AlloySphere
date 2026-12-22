import { createSupabaseServerClient } from '@/lib/supabase/server';
import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { parseSelfServiceRole, safeRelativePath } from '@/lib/security/sanitize';
import { getClientIp } from '@/lib/security/http';
import { RATE_LIMITS, rateLimit } from '@/lib/security/rate-limit';

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  // Only same-site relative paths are allowed (prevents open redirects).
  const next = safeRelativePath(searchParams.get('next'), '/role-selection') ?? '/role-selection';

  const limit = await rateLimit(RATE_LIMITS.authCallback, getClientIp(request));
  if (!limit.allowed) {
    return NextResponse.redirect(`${origin}/login?error=too_many_attempts`);
  }

  if (code) {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error) {
      // Check if profile exists and has role/onboarding
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const cookieStore = await cookies();
        // The cookie is client-controlled: accept only the self-service roles.
        // ('admin' can never be chosen here; the database also blocks it.)
        const pendingRole = parseSelfServiceRole(cookieStore.get('pending_role')?.value);

        const { data: existingProfile } = await supabase
          .from('profiles')
          .select('role, onboarding_complete')
          .eq('user_id', user.id)
          .single();

        // A role picked before sign-in may only set up a new (not yet onboarded) account.
        let profile = existingProfile;
        if (pendingRole && existingProfile && !existingProfile.onboarding_complete && existingProfile.role !== 'admin') {
          const { data: updated } = await supabase
            .from('profiles')
            .update({ role: pendingRole })
            .eq('user_id', user.id)
            .select('role, onboarding_complete')
            .single();
          if (updated) profile = updated;
        }

        let redirectUrl: string;

        if (profile?.onboarding_complete) {
          const returnTo = safeRelativePath(cookieStore.get('after_login')?.value);
          redirectUrl = `${origin}${returnTo?.startsWith('/automation/connect') ? returnTo : '/home'}`;
        } else if (pendingRole || (profile?.role && profile.role !== 'talent')) {
          // Role was explicitly selected (either via cookie or previously saved in DB)
          redirectUrl = `${origin}/onboarding`;
        } else {
          // No explicit role — send to role selection
          redirectUrl = `${origin}/role-selection`;
        }

        const response = NextResponse.redirect(redirectUrl);

        // Clear pending role and set role_selected for middleware
        response.cookies.set('pending_role', '', { maxAge: 0, path: '/' });
        response.cookies.set('after_login', '', { maxAge: 0, path: '/' });
        if (pendingRole) {
          response.cookies.set('role_selected', 'true', {
            path: '/',
            maxAge: 31536000,
            sameSite: 'lax',
            secure: process.env.NODE_ENV === 'production',
          });
        }

        return response;
      }

      return NextResponse.redirect(`${origin}${next}`);
    }
  }

  // Auth error — redirect to login with error
  return NextResponse.redirect(`${origin}/login?error=auth_callback_error`);
}
