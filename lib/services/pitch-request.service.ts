import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { analyticsService } from '@/lib/services/analytics.service';
import { MAX_INTRO_REQUESTS_PER_30_DAYS, MAX_PENDING_INTRO_REQUESTS } from '@/lib/automation/limits';
import type { PitchRequest, PitchRequestInsert } from '@/lib/types';

/** Maximum unanswered pitch requests an investor can have at once. */
export const MAX_PENDING_PITCH_REQUESTS = 5;
export { MAX_PENDING_INTRO_REQUESTS, MAX_INTRO_REQUESTS_PER_30_DAYS };

const INVESTOR_FIELDS = 'investor:profiles!pitch_requests_investor_id_fkey(id, name, avatar_url, headline, role)';
const FOUNDER_FIELDS = 'founder:profiles!pitch_requests_founder_id_fkey(id, name, avatar_url, headline)';
const STARTUP_FIELDS = 'startup:startups!pitch_requests_startup_id_fkey(id, name, slug, logo_url, industry, stage)';

export const pitchRequestService = {
  /**
   * Create a pitch request from an investor to a startup's founder
   */
  async createPitchRequest(data: PitchRequestInsert) {
    const supabase = getSupabaseBrowserClient();
    
    // Keep investors focused: cap how many unanswered requests they can have open.
    const { count } = await supabase
      .from('pitch_requests')
      .select('id', { count: 'exact', head: true })
      .eq('investor_id', data.investor_id)
      .eq('initiated_by', 'investor')
      .eq('status', 'pending');

    if ((count ?? 0) >= MAX_PENDING_PITCH_REQUESTS) {
      return {
        data: null,
        error: {
          message: `You have ${MAX_PENDING_PITCH_REQUESTS} pitch requests waiting for a reply. Withdraw one or wait for founders to respond before sending another.`,
          code: 'LIMIT_EXCEEDED',
        } as any,
      };
    }

    const { data: request, error } = await supabase
      .from('pitch_requests')
      .insert({ ...data, initiated_by: 'investor' })
      .select()
      .single();

    if (!error) analyticsService.track('pitch_request_sent', { from: 'investor' });
    return { data: request as PitchRequest | null, error };
  },

  /**
   * Founder asks an investor for an intro on behalf of their startup.
   * The database enforces the same limits and that the founder owns the startup.
   */
  async createIntroRequest(data: { founder_id: string; startup_id: string; investor_id: string; message: string | null }) {
    const supabase = getSupabaseBrowserClient();

    const { count } = await supabase
      .from('pitch_requests')
      .select('id', { count: 'exact', head: true })
      .eq('startup_id', data.startup_id)
      .eq('initiated_by', 'founder')
      .eq('status', 'pending');

    if ((count ?? 0) >= MAX_PENDING_INTRO_REQUESTS) {
      return {
        data: null,
        error: {
          message: `You have ${MAX_PENDING_INTRO_REQUESTS} intro requests waiting for a reply. Withdraw one or wait for investors to respond.`,
          code: 'LIMIT_EXCEEDED',
        } as any,
      };
    }

    const { data: request, error } = await supabase
      .from('pitch_requests')
      .insert({ ...data, initiated_by: 'founder' })
      .select()
      .single();

    if (!error) analyticsService.track('pitch_request_sent', { from: 'founder' });
    return { data: request as PitchRequest | null, error };
  },

  /** Every request the user is part of, in either direction. */
  async getAllForProfile(profileId: string, role: string | null | undefined) {
    const supabase = getSupabaseBrowserClient();
    const column = role === 'investor' ? 'investor_id' : 'founder_id';
    const { data, error } = await supabase
      .from('pitch_requests')
      .select(`*, ${INVESTOR_FIELDS}, ${FOUNDER_FIELDS}, ${STARTUP_FIELDS}`)
      .eq(column, profileId)
      .order('created_at', { ascending: false });
    return { data: data ?? [], error };
  },

  /** The founder's existing request with an investor, in either direction. */
  async findBetween(startupId: string, investorId: string) {
    const supabase = getSupabaseBrowserClient();
    const { data, error } = await supabase
      .from('pitch_requests')
      .select('id, status, initiated_by')
      .eq('startup_id', startupId)
      .eq('investor_id', investorId)
      .maybeSingle();
    return { data, error };
  },

  /**
   * Get a single pitch request by ID
   */
  async getPitchRequest(requestId: string) {
    const supabase = getSupabaseBrowserClient();
    const { data, error } = await supabase
      .from('pitch_requests')
      .select('*, investor:profiles!pitch_requests_investor_id_fkey(id, name, avatar_url, headline), startup:startups!pitch_requests_startup_id_fkey(id, name, slug, logo_url, industry)')
      .eq('id', requestId)
      .single();

    return { data, error };
  },

  /**
   * Get outgoing pitch requests for an investor
   */
  async getMyPitchRequests(investorId: string) {
    const supabase = getSupabaseBrowserClient();
    const { data, error } = await supabase
      .from('pitch_requests')
      .select('*, startup:startups!pitch_requests_startup_id_fkey(id, name, slug, logo_url, industry, stage)')
      .eq('investor_id', investorId)
      .order('created_at', { ascending: false });

    return { data: data ?? [], error };
  },

  /**
   * Get incoming pitch requests for a founder (across all their startups)
   */
  async getIncomingPitchRequests(founderId: string) {
    const supabase = getSupabaseBrowserClient();
    const { data, error } = await supabase
      .from('pitch_requests')
      .select('*, investor:profiles!pitch_requests_investor_id_fkey(id, name, avatar_url, headline, role), startup:startups!pitch_requests_startup_id_fkey(id, name, slug)')
      .eq('founder_id', founderId)
      .order('created_at', { ascending: false });

    return { data: data ?? [], error };
  },

  /**
   * Check if investor already sent a pitch request for a startup
   */
  async hasPitchRequest(investorId: string, startupId: string) {
    const supabase = getSupabaseBrowserClient();
    const { data, error } = await supabase
      .from('pitch_requests')
      .select('id, status, initiated_by')
      .eq('investor_id', investorId)
      .eq('startup_id', startupId)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    return { data, exists: !!data, error };
  },

  /**
   * The receiving side responds to a request (accept or decline): the founder
   * for an investor's pitch request, the investor for a founder's intro request.
   */
  async respondToPitchRequest(requestId: string, status: 'accepted' | 'declined', response?: string) {
    const supabase = getSupabaseBrowserClient();
    const { data, error } = await supabase
      .from('pitch_requests')
      .update({
        status,
        response: response || null,
        responded_at: new Date().toISOString(),
      })
      .eq('id', requestId)
      .select('*')
      .single();

    if (!error && status === 'accepted') analyticsService.track('connection_accepted', { from: data?.initiated_by ?? null });

    // The investor is notified by the database (trigger notify_pitch_response).

    return { data: data as PitchRequest | null, error };
  },

  /**
   * The side that sent a request withdraws it
   */
  async cancelPitchRequest(requestId: string) {
    const supabase = getSupabaseBrowserClient();
    const { error } = await supabase
      .from('pitch_requests')
      .delete()
      .eq('id', requestId);

    return { error };
  },
};
