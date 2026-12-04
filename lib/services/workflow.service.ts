import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import type { Startup } from '@/lib/types';

export type WorkspaceMemberRole = 'owner' | 'admin' | 'member' | 'viewer';

export interface WorkspaceContext {
  startup: Startup | null;
  /** The signed-in user's role inside the startup, or null when they have none. */
  memberRole: WorkspaceMemberRole | null;
}

/**
 * Cross-role workflow helpers shared by the founder, talent and investor flows.
 */
export const workflowService = {
  /**
   * The startup whose workspace the user should see: the one they own, otherwise
   * the most recent startup they are an active team member of. Never falls back
   * to an unrelated startup.
   */
  async getWorkspaceContext(profileId: string): Promise<WorkspaceContext> {
    const supabase = getSupabaseBrowserClient();

    const { data: owned } = await supabase
      .from('startups')
      .select('*')
      .eq('owner_id', profileId)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (owned) return { startup: owned as Startup, memberRole: 'owner' };

    const { data: membership } = await supabase
      .from('startup_members')
      .select('role, startup:startups(*)')
      .eq('user_id', profileId)
      .eq('status', 'active')
      .order('joined_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    const startup = (membership as { startup?: Startup | null } | null)?.startup ?? null;
    if (!startup) return { startup: null, memberRole: null };

    return {
      startup,
      memberRole: ((membership as { role?: WorkspaceMemberRole }).role ?? 'member'),
    };
  },

  /** Every role a startup has posted, including paused and closed ones (for its hiring team). */
  async listStartupRoles(startupId: string) {
    const supabase = getSupabaseBrowserClient();
    const { data, error } = await supabase
      .from('opportunities')
      .select('*')
      .eq('startup_id', startupId)
      .order('created_at', { ascending: false });
    return { data: data ?? [], error };
  },

  async setRoleStatus(opportunityId: string, status: 'open' | 'paused' | 'closed') {
    const supabase = getSupabaseBrowserClient();
    const { error } = await supabase.from('opportunities').update({ status }).eq('id', opportunityId);
    return { error };
  },

  /**
   * Open (or reuse) a 1:1 conversation with another member and return its id.
   */
  async openDirectMessage(myProfileId: string, otherProfileId: string) {
    const supabase = getSupabaseBrowserClient();
    const { data, error } = await supabase.rpc('find_or_create_dm', {
      p_user_a: myProfileId,
      p_user_b: otherProfileId,
    });
    return { conversationId: (data as string | null) ?? null, error };
  },

  // ===== Direct messages =====

  async listConversations(profileId: string) {
    const supabase = getSupabaseBrowserClient();
    const { data: mine } = await supabase
      .from('conversation_participants')
      .select('conversation_id')
      .eq('user_id', profileId);
    const ids = (mine ?? []).map((p: { conversation_id: string }) => p.conversation_id);
    if (!ids.length) return { data: [], error: null };

    const { data, error } = await supabase
      .from('conversations')
      .select(`
        id, type, name, last_message_at,
        participants:conversation_participants(
          user_id,
          last_read_at,
          profile:profiles(id, name, avatar_url, headline, role)
        )
      `)
      .in('id', ids)
      .order('last_message_at', { ascending: false });
    return { data: data ?? [], error };
  },

  async listMessages(conversationId: string, limit = 100) {
    const supabase = getSupabaseBrowserClient();
    const { data, error } = await supabase
      .from('messages')
      .select('id, conversation_id, sender_id, content, created_at')
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: false })
      .limit(limit);
    return { data: (data ?? []).slice().reverse(), error };
  },

  async sendMessage(conversationId: string, senderId: string, content: string) {
    const supabase = getSupabaseBrowserClient();
    const { data, error } = await supabase
      .from('messages')
      .insert({ conversation_id: conversationId, sender_id: senderId, content })
      .select('id, conversation_id, sender_id, content, created_at')
      .single();
    return { data, error };
  },

  /** Marks a conversation read for the current user (participants may only update their own row). */
  async markConversationRead(conversationId: string, profileId: string) {
    const supabase = getSupabaseBrowserClient();
    const { error } = await supabase
      .from('conversation_participants')
      .update({ last_read_at: new Date().toISOString() })
      .eq('conversation_id', conversationId)
      .eq('user_id', profileId);
    return { error };
  },
};
