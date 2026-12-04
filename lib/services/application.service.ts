import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import type { Application, ApplicationInsert, ApplicationStatus, ApplicationPipelineView } from '@/lib/types';
import { realtimeService } from './realtime.service';

export const applicationService = {
  async apply(data: ApplicationInsert) {
    const supabase = getSupabaseBrowserClient();
    const { data: app, error } = await supabase
      .from('applications')
      .insert(data)
      .select()
      .single();
    return { data: app as Application | null, error };
  },

  async getApplication(appId: string) {
    const supabase = getSupabaseBrowserClient();
    const { data, error } = await supabase
      .from('application_pipeline_view')
      .select('*')
      .eq('id', appId)
      .single();
    return { data: data as ApplicationPipelineView | null, error };
  },

  async getMyApplications(applicantId: string, options?: { status?: ApplicationStatus; page?: number; pageSize?: number }) {
    const supabase = getSupabaseBrowserClient();
    const page = options?.page ?? 1;
    const pageSize = options?.pageSize ?? 20;
    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;

    // Query the table (not application_pipeline_view): the live view has no
    // applicant_id column, so filtering it by applicant failed for every talent.
    let query = supabase
      .from('applications')
      .select(`
        id, status, cover_letter, applied_at, reviewed_at, opportunity_id, startup_id, applicant_id,
        opportunity:opportunities(title, commitment, location),
        startup:startups(name, slug, logo_url, owner_id)
      `, { count: 'exact' })
      .eq('applicant_id', applicantId);

    if (options?.status) query = query.eq('status', options.status);

    const { data, error, count } = await query
      .order('applied_at', { ascending: false })
      .range(from, to);

    // Flatten to the shape the pages already use (same field names as the view).
    const rows = (data ?? []).map((row: any) => ({
      ...row,
      opportunity_title: row.opportunity?.title ?? null,
      commitment: row.opportunity?.commitment ?? null,
      location: row.opportunity?.location ?? null,
      startup_name: row.startup?.name ?? null,
      startup_slug: row.startup?.slug ?? null,
      startup_logo: row.startup?.logo_url ?? null,
      startup_owner_id: row.startup?.owner_id ?? null,
    }));

    return { data: rows, count: count ?? 0, page, pageSize, error };
  },

  async getStartupApplications(startupId: string, options?: { status?: ApplicationStatus; opportunityId?: string; page?: number; pageSize?: number }) {
    const supabase = getSupabaseBrowserClient();
    const page = options?.page ?? 1;
    const pageSize = options?.pageSize ?? 20;
    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;

    // Query the raw applications table with joins — the pipeline view doesn't expose startup_id or opportunity_id.
    let query = supabase
      .from('applications')
      .select(`
        *,
        opportunity:opportunities!inner(id, title, commitment, location),
        startup:startups!inner(id, name, logo_url, slug),
        applicant:profiles!applications_applicant_id_fkey(id, name, avatar_url, headline, skills)
      `, { count: 'exact' })
      .eq('startup_id', startupId);

    if (options?.status) query = query.eq('status', options.status);
    if (options?.opportunityId) query = query.eq('opportunity_id', options.opportunityId);

    const { data, error, count } = await query
      .order('applied_at', { ascending: false })
      .range(from, to);

    return { data: data ?? [], count: count ?? 0, page, pageSize, error };
  },

  async updateStatus(appId: string, status: ApplicationStatus) {
    const supabase = getSupabaseBrowserClient();
    const updates: Partial<Application> = { status };
    // Only the hiring team may set reviewed_at (enforced by enforce_application_rules);
    // an applicant withdrawing must send the status change alone.
    if (status !== 'applied' && status !== 'withdrawn') updates.reviewed_at = new Date().toISOString();

    const { data, error } = await supabase
      .from('applications')
      .update(updates)
      .eq('id', appId)
      .select()
      .single();

    // Notifications and the "accepted applicant joins the team" step run in the
    // database (trigger notify_application_status) so they happen atomically and
    // are not blocked by row-level security on notifications/startup_members.

    return { data: data as Application | null, error };
  },

  async withdraw(appId: string) {
    return this.updateStatus(appId, 'withdrawn');
  },

  subscribeToApplications(startupId: string, callback: (payload: unknown) => void) {
    return realtimeService.subscribeToTableChanges({
      channelId: `applications-${startupId}`,
      table: 'applications',
      event: '*',
      filter: `startup_id=eq.${startupId}`,
      callback
    });
  },
};
