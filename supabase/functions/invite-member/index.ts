// supabase/functions/invite-member/index.ts
import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';
import { corsHeaders, json, requireUser, serverError, serviceClient } from '../_shared/security.ts';

// 'owner' can never be granted by invitation.
const INVITABLE_ROLES = ['admin', 'member', 'viewer'];

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders(req) });
  if (req.method !== 'POST') return json(req, { error: 'Method not allowed' }, 405);

  try {
    const supabase = serviceClient();
    const user = await requireUser(req, supabase);
    if (!user) return json(req, { error: 'Unauthorized' }, 401);

    const { startup_id, invitee_user_id, role: requestedRole } = await req.json();
    if (!startup_id || !invitee_user_id) {
      return json(req, { error: 'startup_id and invitee_user_id required' }, 400);
    }
    const role = requestedRole ?? 'member';
    if (!INVITABLE_ROLES.includes(role)) {
      return json(req, { error: 'Invalid role' }, 400);
    }

    // Verify inviter is admin/owner
    const { data: inviterProfile } = await supabase.from('profiles').select('id').eq('user_id', user.id).single();
    const { data: membership } = await supabase
      .from('startup_members')
      .select('role')
      .eq('startup_id', startup_id)
      .eq('user_id', inviterProfile?.id)
      .eq('status', 'active')
      .single();

    if (!membership || !['owner', 'admin'].includes(membership.role)) {
      return json(req, { error: 'Not authorized to invite' }, 403);
    }
    // Only the owner may create new admins.
    if (role === 'admin' && membership.role !== 'owner') {
      return json(req, { error: 'Only the owner can invite admins' }, 403);
    }

    // Create invitation
    const { data: member, error } = await supabase
      .from('startup_members')
      .insert({ startup_id, user_id: invitee_user_id, role, status: 'invited' })
      .select()
      .single();

    if (error) throw error;

    // Send notification to invitee
    const { data: startup } = await supabase.from('startups').select('name').eq('id', startup_id).single();
    await supabase.from('notifications').insert({
      user_id: invitee_user_id,
      type: 'member_invited',
      title: `You've been invited to ${startup?.name}`,
      body: `You've been invited to join as a ${role}`,
      data: { startup_id, membership_id: member.id },
    });

    return json(req, { data: member }, 201);
  } catch (error) {
    return serverError(req, 'invite-member', error);
  }
});
