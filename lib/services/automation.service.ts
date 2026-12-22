import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { DEFAULT_AI_SETTINGS, type AiAction, type AiSettings } from '@/lib/automation/types';
import type { PitchReport } from '@/lib/automation/pitch-report-types';

const SETTINGS_FIELDS =
  'auto_report, apply_mode, apply_min_score, apply_weekly_limit, apply_commitments, apply_include_unpaid, apply_note';

export interface AiConnection {
  id: string;
  name: string;
  created_at: string;
  last_used_at: string | null;
}

/** Calls one of our API routes and turns failures into a message to show. */
async function call<T>(url: string, init?: { method?: string; body?: unknown }): Promise<{ data: T | null; error: string | null }> {
  try {
    const res = await fetch(url, {
      method: init?.method ?? (init?.body ? 'POST' : 'GET'),
      cache: 'no-store',
      headers: init?.body ? { 'Content-Type': 'application/json' } : undefined,
      body: init?.body ? JSON.stringify(init.body) : undefined,
    });
    const json = await res.json().catch(() => null);
    if (!res.ok) return { data: null, error: json?.error ?? 'Something went wrong. Please try again.' };
    return { data: json as T, error: null };
  } catch {
    return { data: null, error: 'Could not reach AlloySphere. Check your connection and try again.' };
  }
}

export const automationService = {
  /** Drafts still waiting, plus the latest decided ones. */
  async listActions(profileId: string) {
    const supabase = getSupabaseBrowserClient();
    const fields = 'id, kind, payload, summary, source, client_name, status, result, created_at, expires_at, decided_at';
    const [pending, recent] = await Promise.all([
      supabase.from('ai_actions').select(fields).eq('profile_id', profileId).eq('status', 'pending')
        .gt('expires_at', new Date().toISOString()).order('created_at', { ascending: false }).limit(50),
      supabase.from('ai_actions').select(fields).eq('profile_id', profileId).neq('status', 'pending')
        .order('decided_at', { ascending: false }).limit(10),
    ]);
    return {
      pending: (pending.data ?? []) as AiAction[],
      recent: (recent.data ?? []) as AiAction[],
      error: pending.error ?? recent.error,
    };
  },

  decide(id: string, decision: 'approve' | 'reject', payload?: Record<string, unknown>) {
    return call<{ status: string }>(`/api/automation/actions/${id}`, { body: { decision, payload } });
  },

  async getSettings(profileId: string) {
    const supabase = getSupabaseBrowserClient();
    const { data, error } = await supabase.from('ai_settings').select(SETTINGS_FIELDS).eq('profile_id', profileId).maybeSingle();
    return { data: { ...DEFAULT_AI_SETTINGS, ...(data as Partial<AiSettings> | null) }, error };
  },

  async saveSettings(profileId: string, values: Partial<AiSettings>) {
    const supabase = getSupabaseBrowserClient();
    const { error } = await supabase.from('ai_settings').upsert({ profile_id: profileId, ...values }, { onConflict: 'profile_id' });
    return { error };
  },

  runAutopilot() {
    return call<{ mode: string; sent: number; drafted: number; reason?: string }>('/api/automation/autopilot', { method: 'POST' });
  },

  listConnections() {
    return call<{ url: string; connections: AiConnection[] }>('/api/automation/connections');
  },
  disconnect(id: string) {
    return call('/api/automation/connections', { method: 'DELETE', body: { id } });
  },

  /** Reports this investor already has, keyed by pitch request id. */
  async getReports(ids: string[]) {
    const map: Record<string, PitchReport> = {};
    if (!ids.length) return map;
    const supabase = getSupabaseBrowserClient();
    const { data } = await supabase.from('pitch_reports').select('pitch_request_id, report').in('pitch_request_id', ids.slice(0, 200));
    for (const row of data ?? []) map[row.pitch_request_id as string] = row.report as PitchReport;
    return map;
  },
  writeReport(pitchRequestId: string) {
    return call<{ report: PitchReport }>('/api/automation/pitch-report', { body: { pitch_request_id: pitchRequestId } });
  },
};
