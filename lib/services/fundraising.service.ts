import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { safeFileName } from '@/lib/uploads';
import {
  DATA_ROOM_UPLOAD,
  dataRoomPath,
  type PipelineStage,
  type StartupDocument,
  type StartupFundraising,
} from '@/lib/fundraising';

export interface DataRoomRequest {
  id: string;
  startup_id: string;
  investor_id: string;
  message: string | null;
  status: 'pending' | 'approved' | 'declined';
  created_at: string;
  responded_at: string | null;
  investor?: { id: string; name: string; avatar_url: string | null; headline: string | null } | null;
}

export interface DataRoomAccessRow {
  access_id: string;
  investor_profile_id: string;
  investor_name: string;
  investor_avatar: string | null;
  investor_headline: string | null;
  status: 'active' | 'revoked' | 'expired';
  expires_at: string | null;
  created_at: string;
  last_viewed_at: string | null;
  views: number;
}

export interface DataRoomActivityRow {
  id: string;
  document_name: string;
  action: string;
  viewer_profile_id: string | null;
  viewer_name: string | null;
  created_at: string;
}

const BUCKET = 'startup_documents';

function normalize(row: any): StartupFundraising | null {
  if (!row) return null;
  return {
    ...row,
    ask_amount: row.ask_amount === null ? null : Number(row.ask_amount),
    committed_amount: row.committed_amount === null ? null : Number(row.committed_amount),
    min_ticket: row.min_ticket === null ? null : Number(row.min_ticket),
    monthly_revenue: row.monthly_revenue === null ? null : Number(row.monthly_revenue),
    growth_rate_pct: row.growth_rate_pct === null ? null : Number(row.growth_rate_pct),
    extra_metrics: Array.isArray(row.extra_metrics) ? row.extra_metrics : [],
  } as StartupFundraising;
}

export const fundraisingService = {
  /**
   * The fundraising profile, or null when it is missing or not visible to the
   * caller. The database leaves out the deal terms unless the caller is on the
   * team or is an investor the founder approved (see terms_visible).
   */
  async get(startupId: string) {
    const supabase = getSupabaseBrowserClient();
    const { data, error } = await supabase
      .rpc('fundraising_profiles', { p_startup_ids: [startupId] })
      .maybeSingle();
    return { data: normalize(data), error };
  },

  /** Fundraising profiles the caller can see, keyed by startup id. */
  async getMany(startupIds: string[]) {
    const map = new Map<string, StartupFundraising>();
    if (startupIds.length === 0) return { data: map, error: null };
    const supabase = getSupabaseBrowserClient();
    const { data, error } = await supabase
      .rpc('fundraising_profiles', { p_startup_ids: startupIds.slice(0, 200) });
    (data ?? []).forEach((row: any) => {
      const n = normalize(row);
      if (n) map.set(n.startup_id, n);
    });
    return { data: map, error };
  },

  async save(startupId: string, values: Partial<StartupFundraising>) {
    const supabase = getSupabaseBrowserClient();
    const rest: Record<string, unknown> = { ...values };
    delete rest.startup_id;
    delete rest.created_at;
    delete rest.updated_at;
    delete rest.terms_visible;
    const { data, error } = await supabase
      .from('startup_fundraising')
      .upsert({ ...rest, startup_id: startupId }, { onConflict: 'startup_id' })
      .select('*')
      .single();
    return { data: normalize(data), error };
  },

  // ---------------------------------------------------------------- documents

  /** Documents the caller can see for a startup (RLS decides which). */
  async listDocuments(startupId: string) {
    const supabase = getSupabaseBrowserClient();
    const { data, error } = await supabase
      .from('startup_documents')
      .select('id, startup_id, uploaded_by, name, file_url, category, document_type, file_size, file_type, is_public, created_at')
      .eq('startup_id', startupId)
      .order('created_at', { ascending: false });
    return { data: (data ?? []) as StartupDocument[], error };
  },

  async uploadDocument(input: {
    startupId: string;
    file: File;
    name: string;
    documentType: string;
    category: 'investor_facing' | 'internal';
    isPublic: boolean;
  }) {
    const supabase = getSupabaseBrowserClient();
    const { file } = input;
    if (file.size === 0) return { data: null, error: { message: `"${file.name}" is empty.` } };
    if (file.size > DATA_ROOM_UPLOAD.maxBytes) {
      return { data: null, error: { message: `"${file.name}" is larger than 20 MB.` } };
    }
    if (!DATA_ROOM_UPLOAD.types.includes(file.type)) {
      return { data: null, error: { message: `Use ${DATA_ROOM_UPLOAD.label}.` } };
    }

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { data: null, error: { message: 'Please sign in again.' } };

    const path = dataRoomPath(user.id, input.startupId, safeFileName(file.name));
    const { error: uploadError } = await supabase.storage.from(BUCKET).upload(path, file, {
      contentType: file.type,
      upsert: false,
    });
    if (uploadError) return { data: null, error: uploadError };

    const { data, error } = await supabase
      .from('startup_documents')
      .insert({
        startup_id: input.startupId,
        uploaded_by: user.id,
        name: input.name.trim().slice(0, 140) || file.name,
        file_url: path,
        category: input.category,
        document_type: input.documentType,
        file_size: file.size,
        file_type: file.type,
        is_public: input.category === 'investor_facing' && input.isPublic,
      })
      .select('*')
      .single();

    if (error) {
      await supabase.storage.from(BUCKET).remove([path]);
      return { data: null, error };
    }

    await supabase.from('document_audit_logs').insert({ document_id: data.id, user_id: user.id, action: 'upload' });

    // Keep the legacy column pointing at the latest deck.
    if (input.documentType === 'pitch_deck') {
      await supabase.from('startups').update({ pitch_deck_url: path }).eq('id', input.startupId);
    }

    return { data: data as StartupDocument, error: null };
  },

  async updateDocument(docId: string, values: Partial<Pick<StartupDocument, 'name' | 'category' | 'is_public' | 'document_type'>>) {
    const supabase = getSupabaseBrowserClient();
    const patch: Record<string, unknown> = { ...values, updated_at: new Date().toISOString() };
    if (values.category === 'internal') patch.is_public = false;
    const { data, error } = await supabase.from('startup_documents').update(patch).eq('id', docId).select('*').single();
    return { data: data as StartupDocument | null, error };
  },

  async deleteDocument(doc: Pick<StartupDocument, 'id' | 'file_url'>) {
    const supabase = getSupabaseBrowserClient();
    const { error } = await supabase.from('startup_documents').delete().eq('id', doc.id);
    if (!error) await supabase.storage.from(BUCKET).remove([doc.file_url]);
    return { error };
  },

  /** A short-lived link to open a document; the view is logged for the founder. */
  async openDocument(doc: Pick<StartupDocument, 'id' | 'file_url'>, action: 'view' | 'download' = 'view') {
    const supabase = getSupabaseBrowserClient();
    const { data, error } = await supabase.storage
      .from(BUCKET)
      .createSignedUrl(doc.file_url, 60 * 5, action === 'download' ? { download: true } : undefined);
    if (error || !data?.signedUrl) return { url: null, error: error ?? { message: 'File not available' } };
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      await supabase.from('document_audit_logs').insert({ document_id: doc.id, user_id: user.id, action });
    }
    return { url: data.signedUrl, error: null };
  },

  // ----------------------------------------------------------- data room access

  async requestAccess(startupId: string, investorProfileId: string, message: string) {
    const supabase = getSupabaseBrowserClient();
    const { data, error } = await supabase
      .from('data_room_requests')
      .insert({ startup_id: startupId, investor_id: investorProfileId, message: message.trim() || null })
      .select('*')
      .single();
    return { data: data as DataRoomRequest | null, error };
  },

  async withdrawRequest(requestId: string) {
    const supabase = getSupabaseBrowserClient();
    const { error } = await supabase.from('data_room_requests').delete().eq('id', requestId);
    return { error };
  },

  async myRequest(startupId: string, investorProfileId: string) {
    const supabase = getSupabaseBrowserClient();
    const { data, error } = await supabase
      .from('data_room_requests')
      .select('*')
      .eq('startup_id', startupId)
      .eq('investor_id', investorProfileId)
      .maybeSingle();
    return { data: data as DataRoomRequest | null, error };
  },

  async myAccess(startupId: string) {
    const supabase = getSupabaseBrowserClient();
    const { data, error } = await supabase.rpc('my_data_room_access', { p_startup_id: startupId });
    const row = Array.isArray(data) ? data[0] : null;
    return { data: (row ?? null) as { status: string; expires_at: string | null } | null, error };
  },

  async listRequests(startupId: string) {
    const supabase = getSupabaseBrowserClient();
    const { data, error } = await supabase
      .from('data_room_requests')
      .select('*, investor:profiles!data_room_requests_investor_id_fkey(id, name, avatar_url, headline)')
      .eq('startup_id', startupId)
      .order('created_at', { ascending: false });
    return { data: (data ?? []) as DataRoomRequest[], error };
  },

  async grantAccess(startupId: string, investorProfileId: string, expiresInDays: number | null) {
    const supabase = getSupabaseBrowserClient();
    const { data, error } = await supabase.rpc('grant_data_room_access', {
      p_startup_id: startupId,
      p_investor_profile_id: investorProfileId,
      p_expires_in_days: expiresInDays,
    });
    return { data, error };
  },

  async declineRequest(requestId: string) {
    const supabase = getSupabaseBrowserClient();
    const { error } = await supabase.rpc('decline_data_room_request', { p_request_id: requestId });
    return { error };
  },

  async revokeAccess(accessId: string) {
    const supabase = getSupabaseBrowserClient();
    const { error } = await supabase.rpc('revoke_data_room_access', { p_access_id: accessId });
    return { error };
  },

  async listAccess(startupId: string) {
    const supabase = getSupabaseBrowserClient();
    const { data, error } = await supabase.rpc('list_data_room_access', { p_startup_id: startupId });
    return { data: (data ?? []) as DataRoomAccessRow[], error };
  },

  async listActivity(startupId: string, limit = 50) {
    const supabase = getSupabaseBrowserClient();
    const { data, error } = await supabase.rpc('list_data_room_activity', { p_startup_id: startupId, p_limit: limit });
    return { data: (data ?? []) as DataRoomActivityRow[], error };
  },

  // ----------------------------------------------------------------- shortlist

  async listShortlist(profileId: string) {
    const supabase = getSupabaseBrowserClient();
    const { data, error } = await supabase
      .from('saved_startups')
      .select('id, startup_id, notes, pipeline_stage, created_at, updated_at, startup:startups(id, name, slug, logo_url, industry, stage, description, team_size, status)')
      .eq('user_id', profileId)
      .order('updated_at', { ascending: false });
    return { data: data ?? [], error };
  },

  async updateShortlist(savedId: string, values: { notes?: string | null; pipeline_stage?: PipelineStage }) {
    const supabase = getSupabaseBrowserClient();
    const { error } = await supabase.from('saved_startups').update(values).eq('id', savedId);
    return { error };
  },

  async removeFromShortlist(savedId: string) {
    const supabase = getSupabaseBrowserClient();
    const { error } = await supabase.from('saved_startups').delete().eq('id', savedId);
    return { error };
  },
};

/** Turns a database error from the rate-limit triggers into a readable message. */
export function friendlyDbError(error: { message?: string; hint?: string; code?: string } | null | undefined, fallback: string): string {
  if (!error) return fallback;
  if (error.hint === 'LIMIT_EXCEEDED' || error.code === 'P0001' || error.code === 'LIMIT_EXCEEDED') {
    return error.message || fallback;
  }
  if (error.code === '23505') return 'You have already sent this request.';
  return fallback;
}
