import 'server-only';

import type { User } from '@supabase/supabase-js';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export interface AuthContext {
  user: User;
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>;
}

export interface ProfileContext extends AuthContext {
  profile: { id: string; role: string; onboarding_complete: boolean | null };
}

/**
 * Returns the signed-in user, verified with Supabase Auth (getUser validates the
 * JWT with the auth server; never trust getSession() on the server).
 * Returns null when there is no valid session.
 */
export async function getAuthContext(): Promise<AuthContext | null> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) return null;
  return { user, supabase };
}

/** As getAuthContext, plus the caller's profile row (role is read from the database, never from the client). */
export async function getProfileContext(): Promise<ProfileContext | null> {
  const ctx = await getAuthContext();
  if (!ctx) return null;
  const { data: profile } = await ctx.supabase
    .from('profiles')
    .select('id, role, onboarding_complete')
    .eq('user_id', ctx.user.id)
    .single();
  if (!profile) return null;
  return { ...ctx, profile };
}

/** True only for users whose database role is 'admin'. */
export async function getAdminContext(): Promise<ProfileContext | null> {
  const ctx = await getProfileContext();
  return ctx && ctx.profile.role === 'admin' ? ctx : null;
}
