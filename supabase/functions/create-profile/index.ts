// supabase/functions/create-profile/index.ts
// Create or update the CALLER's own profile.
// Security: the user id comes from the verified access token, never from the
// body; 'admin' (or any non self-service role) can never be set; the role can
// only be chosen before onboarding is complete.
import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';
import { corsHeaders, json, requireUser, SELF_SERVICE_ROLES, serverError, serviceClient } from '../_shared/security.ts';

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : undefined);

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders(req) });
  if (req.method !== 'POST') return json(req, { error: 'Method not allowed' }, 405);

  try {
    const supabase = serviceClient();
    const user = await requireUser(req, supabase);
    if (!user) return json(req, { error: 'Unauthorized' }, 401);

    const body = await req.json();
    const name = str(body.name, 120);
    if (!name) return json(req, { error: 'name is required' }, 400);

    const role = SELF_SERVICE_ROLES.includes(body.role) ? body.role : undefined;
    const fields: Record<string, unknown> = {
      name,
      avatar_url: str(body.avatar_url, 1000),
      username: str(body.username, 50),
      bio: str(body.bio, 2000),
      headline: str(body.headline, 200),
      skills: Array.isArray(body.skills) ? body.skills.filter((s: unknown) => typeof s === 'string').slice(0, 50) : undefined,
    };
    Object.keys(fields).forEach((k) => fields[k] === undefined && delete fields[k]);

    const { data: existing } = await supabase
      .from('profiles')
      .select('id, role, onboarding_complete')
      .eq('user_id', user.id)
      .maybeSingle();

    let result;
    if (existing) {
      if (role && !existing.onboarding_complete && existing.role !== 'admin') fields.role = role;
      result = await supabase.from('profiles').update(fields).eq('user_id', user.id).select().single();
    } else {
      result = await supabase
        .from('profiles')
        .insert({ ...fields, user_id: user.id, role: role ?? 'talent' })
        .select()
        .single();
    }

    if (result.error) throw result.error;
    return json(req, { data: result.data }, 200);
  } catch (error) {
    return serverError(req, 'create-profile', error);
  }
});
