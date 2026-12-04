// supabase/functions/audit-log/index.ts
// Server-to-server only: callers must present the service-role key.
// (Previously anyone holding the public anon key could forge audit entries.)
import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';
import { corsHeaders, isServiceRoleCaller, json, serverError, serviceClient } from '../_shared/security.ts';

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders(req) });
  if (req.method !== 'POST') return json(req, { error: 'Method not allowed' }, 405);
  if (!isServiceRoleCaller(req)) return json(req, { error: 'Forbidden' }, 403);

  try {
    const supabase = serviceClient();
    const { actor_id, action, target_type, target_id, before_data, after_data } = await req.json();

    if (typeof action !== 'string' || !action || action.length > 100) {
      return json(req, { error: 'action is required' }, 400);
    }

    const ip_address = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || req.headers.get('x-real-ip') || null;
    const user_agent = req.headers.get('user-agent')?.slice(0, 500) || null;

    const { data, error } = await supabase
      .from('audit_logs')
      .insert({ actor_id, action, target_type, target_id, before_data, after_data, ip_address, user_agent })
      .select()
      .single();

    if (error) throw error;
    return json(req, { data }, 201);
  } catch (error) {
    return serverError(req, 'audit-log', error);
  }
});
