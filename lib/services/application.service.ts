import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import type { Application, ApplicationInsert, ApplicationStatus, ApplicationPipelineView } from '@/lib/types';
import { analyticsService } from '@/lib/services/analytics.service';
import { realtimeService } from './realtime.service';

/** PostgREST / Postgres error for a column that doesn't exist yet. */
export function isMissingColumn(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  return error.code === '42703' || error.code === 'PGRST204' || /column .* does not exist/i.test(error.message ?? '');
}

export const applicationService = {
  async apply(data: ApplicationInsert) {
    const supabase = getSupabaseBrowserClient();
    const { data: app, error } = await supabase
      .from('applications')
      .insert(data)
      .select()
      .single();
    if (!error) analyticsService.track('application_sent');
    return { data: app as Application | null, error };
  },

  /**
   * Apply again after withdrawing. There is one application per person and role,
   * so the withdrawn one is removed first. Other applications are never touched.
   */
  async applyAgain(data: ApplicationInsert) {
    const { error } = await getSupabaseBrowserClient()
      .from('applications')
      .delete()
      .eq('opportunity_id', data.opportunity_id)
      .eq('applicant_id', data.applicant_id)
      .eq('status', 'withdrawn');
    if (error) return { data: null, error };
    return this.apply(data);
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
    // founder_note arrives with migration 00041. Until it is applied, the
    // column is missing, so retry without it rather than break the page.
    const run = (withNote: boolean) => {
      let query = supabase
        .from('applications')
        .select(`
          id, status, cover_letter, applied_at, reviewed_at, updated_at, opportunity_id, startup_id, applicant_id,
          ${withNote ? 'founder_note, founder_note_at,' : ''}
          opportunity:opportunities(title, commitment, location, status),
          startup:startups(name, slug, logo_url, owner_id)
        `, { count: 'exact' })
        .eq('applicant_id', applicantId);
      if (options?.status) query = query.eq('status', options.status);
      return query.order('applied_at', { ascending: false }).range(from, to);
    };

    let { data, error, count } = await run(true);
    if (error && isMissingColumn(error)) ({ data, error, count } = await run(false));

    // Flatten to the shape the pages already use (same field names as the view).
    const rows = (data ?? []).map((row: any) => ({
      ...row,
      opportunity_title: row.opportunity?.title ?? null,
      opportunity_status: row.opportunity?.status ?? null,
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
        applicant:profiles!applications_applicant_id_fkey(id, name, avatar_url, headline, skills, resume_url)
      `, { count: 'exact' })
      .eq('startup_id', startupId);

    if (options?.status) query = query.eq('status', options.status);
    if (options?.opportunityId) query = query.eq('opportunity_id', options.opportunityId);

    const { data, error, count } = await query
      .order('applied_at', { ascending: false })
      .range(from, to);

    return { data: data ?? [], count: count ?? 0, page, pageSize, error };
  },

  async updateStatus(appId: string, status: ApplicationStatus, note?: string | null) {
    const supabase = getSupabaseBrowserClient();
    const updates: Partial<Application> = { status };
    // A short message from the hiring team, shown to the applicant and added
    // to their notification. Only sent when written, so older databases
    // without the column keep working.
    const trimmedNote = note?.trim();
    if (trimmedNote) {
      updates.founder_note = trimmedNote.slice(0, 1000);
      updates.founder_note_at = new Date().toISOString();
    }
    // Only the hiring team may set reviewed_at (enforced by enforce_application_rules);
    // an applicant withdrawing must send the status change alone.
    if (status !== 'applied' && status !== 'withdrawn') updates.reviewed_at = new Date().toISOString();

    const save = (u: Partial<Application>) =>
      supabase.from('applications').update(u).eq('id', appId).select().single();
    let { data, error } = await save(updates);
    let noteDropped = false;
    if (error && trimmedNote && isMissingColumn(error)) {
      // Database not migrated yet: still move the status, tell the caller.
      const { founder_note: _n, founder_note_at: _a, ...rest } = updates;
      void _n; void _a;
      ({ data, error } = await save(rest));
      noteDropped = !error;
    }

    if (!error && status === 'accepted') analyticsService.track('application_accepted');

    // Notifications and the "accepted applicant joins the team" step run in the
    // database (trigger notify_application_status) so they happen atomically and
    // are not blocked by row-level security on notifications/startup_members.

    return { data: data as Application | null, error, noteDropped };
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
