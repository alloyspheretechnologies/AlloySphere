// supabase/functions/handle-application/index.ts
import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';
import { corsHeaders, json, requireUser, serverError, serviceClient } from '../_shared/security.ts';

const VALID_TRANSITIONS: Record<string, string[]> = {
  applied: ['reviewing', 'withdrawn'],
  reviewing: ['interview', 'rejected', 'withdrawn'],
  interview: ['accepted', 'rejected', 'withdrawn'],
  accepted: [],
  rejected: [],
  withdrawn: [],
};

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders(req) });
  if (req.method !== 'POST') return json(req, { error: 'Method not allowed' }, 405);

  try {
    const supabase = serviceClient();
    const user = await requireUser(req, supabase);
    if (!user) return json(req, { error: 'Unauthorized' }, 401);

    const { application_id, new_status } = await req.json();
    if (!application_id || !new_status) {
      return json(req, { error: 'application_id and new_status required' }, 400);
    }

    // Get application
    const { data: app, error: fetchError } = await supabase
      .from('applications')
      .select('*, opportunity:opportunities(title)')
      .eq('id', application_id)
      .single();

    if (fetchError || !app) {
      return json(req, { error: 'Application not found' }, 404);
    }

    // Authorisation: only the applicant may withdraw; only an owner/admin of
    // the hiring startup may move the application through review.
    const { data: profile } = await supabase.from('profiles').select('id').eq('user_id', user.id).single();
    if (!profile) return json(req, { error: 'Forbidden' }, 403);

    if (new_status === 'withdrawn') {
      if (app.applicant_id !== profile.id) return json(req, { error: 'Forbidden' }, 403);
    } else {
      const { data: membership } = await supabase
        .from('startup_members')
        .select('role')
        .eq('startup_id', app.startup_id)
        .eq('user_id', profile.id)
        .eq('status', 'active')
        .maybeSingle();
      if (!membership || !['owner', 'admin'].includes(membership.role)) {
        return json(req, { error: 'Forbidden' }, 403);
      }
    }

    // Validate state transition
    const validNext = VALID_TRANSITIONS[app.status] ?? [];
    if (!validNext.includes(new_status)) {
      return json(req, { error: `Cannot transition from ${app.status} to ${new_status}` }, 400);
    }

    // Update application (triggers handle notifications)
    const { data: updated, error } = await supabase
      .from('applications')
      .update({ status: new_status, reviewed_at: new Date().toISOString() })
      .eq('id', application_id)
      .select()
      .single();

    if (error) throw error;

    return json(req, { data: updated }, 200);
  } catch (error) {
    return serverError(req, 'handle-application', error);
  }
});
