// supabase/functions/send-notification/index.ts
// Server-to-server only: callers must present the service-role key.
// (Previously anyone holding the public anon key could notify, and therefore
// email, any user with arbitrary text and links.)
import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';
import { corsHeaders, isServiceRoleCaller, json, serverError, serviceClient } from '../_shared/security.ts';

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders(req) });
  if (req.method !== 'POST') return json(req, { error: 'Method not allowed' }, 405);
  if (!isServiceRoleCaller(req)) return json(req, { error: 'Forbidden' }, 403);

  try {
    const supabase = serviceClient();
    const { user_id, type, title, body, data } = await req.json();

    if (!user_id || !type || typeof title !== 'string' || !title) {
      return json(req, { error: 'user_id, type, and title are required' }, 400);
    }
    if (title.length > 200 || (typeof body === 'string' && body.length > 2000)) {
      return json(req, { error: 'title or body too long' }, 400);
    }

    const { data: notification, error } = await supabase
      .from('notifications')
      .insert({ user_id, type, title, body, data: data ?? {} })
      .select()
      .single();

    if (error) throw error;
    return json(req, { data: notification }, 201);
  } catch (error) {
    return serverError(req, 'send-notification', error);
  }
});
