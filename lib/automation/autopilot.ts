import 'server-only';

import type { SupabaseClient } from '@supabase/supabase-js';
import { generate } from '@/lib/ai';
import { buildAssistPrompt } from '@/lib/ai/assist';
import type { ProfileContext } from '@/lib/security/auth';
import { scoreRole } from '@/lib/talent/matching';
import type { AiSettings } from './types';

/**
 * Talent auto-apply. Picks open roles above the person's match score, writes a
 * note for each, and either saves a draft (they approve it) or applies, when
 * they chose that. The weekly limit and every other rule are checked again in
 * the database (autopilot_apply), which is the only way it can send anything.
 */

export const MAX_PER_RUN = 3;
const DAY = 86_400_000;

export interface AutopilotRun {
  mode: AiSettings['apply_mode'];
  sent: number;
  drafted: number;
  /** Why nothing (more) happened, for the person. */
  reason?: 'off' | 'not_ready' | 'no_skills' | 'weekly_limit' | 'no_matches' | 'note_failed';
}

type Row = Record<string, unknown>;
interface Role {
  id: string;
  title: string;
  description: string | null;
  required_skills: string[] | null;
  commitment: string;
  pay_unpaid: boolean;
  created_at: string;
  startup: { id: string; name: string; owner_id: string };
}

/** Roles that fit the rules, best match first. Pure, so it is easy to test. */
export function pickRoles(
  roles: Role[],
  person: { id: string; skills: string[] | null; headline: string | null },
  rules: Pick<AiSettings, 'apply_min_score' | 'apply_commitments' | 'apply_include_unpaid'>,
  exclude: Set<string>,
) {
  return roles
    .filter((r) => !exclude.has(r.id) && r.startup.owner_id !== person.id)
    .filter((r) => !rules.apply_commitments.length || rules.apply_commitments.includes(r.commitment))
    .filter((r) => rules.apply_include_unpaid || !r.pay_unpaid)
    .map((r) => scoreRole(r, { skills: person.skills, headline: person.headline }))
    .filter((m) => m.score >= rules.apply_min_score)
    .sort((a, b) => b.score - a.score || b.role.created_at.localeCompare(a.role.created_at));
}

/** A note is only sent if it reads as finished: no [placeholders], not a stub. */
export function usableNote(text: string | null | undefined): string | null {
  const note = (text ?? '').trim();
  if (note.length < 20 || /\[[^\]\n]{2,60}\]/.test(note)) return null;
  return note.slice(0, 2000);
}

async function writeNote(db: SupabaseClient, profileId: string, roleId: string, about: string | null): Promise<string | null> {
  try {
    const prompt = await buildAssistPrompt(
      { profile: { id: profileId, role: 'talent', onboarding_complete: true }, supabase: db } as unknown as ProfileContext,
      {
        task: 'application_note',
        opportunityId: roleId,
        notes: `${(about ?? '').slice(0, 1300)}\nLeave out anything you do not know. Never use [placeholders].`,
      },
    );
    const { text } = await generate({ ...prompt, temperature: 0.5 });
    const note = usableNote(text);
    if (note) return note;
  } catch (err) {
    console.error('[autopilot] note failed', err instanceof Error ? err.message : err);
  }
  // The person's own words are a fine note when the AI is unavailable.
  return usableNote(about);
}

function check<T>(res: { data: T | null; error: { message: string } | null }): T | null {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}

/** One run for one person. `db` is the service-role client. */
export async function runAutopilot(db: SupabaseClient, profileId: string): Promise<AutopilotRun> {
  const [profileRes, settingsRes] = await Promise.all([
    db.from('profiles').select('id, role, onboarding_complete, skills, headline').eq('id', profileId).maybeSingle(),
    db.from('ai_settings').select('*').eq('profile_id', profileId).maybeSingle(),
  ]);
  const profile = check<Row>(profileRes);
  const settings = check<Row>(settingsRes) as unknown as AiSettings | null;
  const mode = settings?.apply_mode ?? 'off';
  const none = (reason: AutopilotRun['reason']): AutopilotRun => ({ mode, sent: 0, drafted: 0, reason });
  if (!settings || mode === 'off') return none('off');
  if (!profile || profile.role !== 'talent' || !profile.onboarding_complete) return none('not_ready');
  const skills = (profile.skills as string[] | null) ?? [];
  if (!skills.length) return none('no_skills');
  await db.from('ai_settings').update({ apply_last_run_at: new Date().toISOString() }).eq('profile_id', profileId);

  // Drafts count towards the weekly limit too, so the inbox never fills up.
  const weekAgo = new Date(Date.now() - 7 * DAY).toISOString();
  const used =
    mode === 'auto'
      ? Number(check(await db.rpc('autopilot_sent_this_week', { p_profile_id: profileId })) ?? 0)
      : await (async () => {
          const res = await db.from('ai_actions').select('id', { count: 'exact', head: true })
            .eq('profile_id', profileId).eq('kind', 'job_application').gt('created_at', weekAgo);
          if (res.error) throw new Error(res.error.message);
          return res.count ?? 0;
        })();
  const slots = Math.min(MAX_PER_RUN, settings.apply_weekly_limit - used);
  if (slots <= 0) return none('weekly_limit');

  const [rolesRes, appliedRes, draftedRes] = await Promise.all([
    db.from('opportunities')
      .select('id, title, description, required_skills, commitment, pay_unpaid, created_at, startup:startups!inner(id, name, owner_id, status, visibility)')
      .eq('status', 'open').eq('startup.status', 'active').eq('startup.visibility', 'public')
      .order('created_at', { ascending: false }).limit(500),
    db.from('applications').select('opportunity_id').eq('applicant_id', profileId),
    // Including rejected drafts: a "no" is not asked again.
    db.from('ai_actions').select('payload').eq('profile_id', profileId).eq('kind', 'job_application').limit(1000),
  ]);
  const exclude = new Set<string>([
    ...(check<Row[]>(appliedRes) ?? []).map((a) => String(a.opportunity_id)),
    ...(check<Row[]>(draftedRes) ?? []).map((a) => String((a.payload as Row).opportunity_id)),
  ]);
  const matches = pickRoles(
    (check(rolesRes) ?? []) as unknown as Role[],
    { id: profileId, skills, headline: profile.headline as string | null },
    settings,
    exclude,
  ).slice(0, slots);
  if (!matches.length) return none('no_matches');

  const notes = await Promise.all(matches.map((m) => writeNote(db, profileId, m.role.id, settings.apply_note)));
  const run: AutopilotRun = { mode, sent: 0, drafted: 0 };
  for (const [i, m] of matches.entries()) {
    const note = notes[i];
    if (!note) continue;
    if (mode === 'auto') {
      const { error } = await db.rpc('autopilot_apply', { p_profile_id: profileId, p_opportunity_id: m.role.id, p_note: note, p_score: m.score });
      if (!error) run.sent += 1;
      else if (error.hint === 'LIMIT_EXCEEDED') break;
      // Closed, already applied, or switched off meanwhile: move on.
      else if (error.code !== 'P0001' && error.code !== '23505') throw new Error(error.message);
    } else {
      const { error } = await db.from('ai_actions').insert({
        profile_id: profileId,
        kind: 'job_application',
        payload: {
          opportunity_id: m.role.id,
          note,
          match_score: m.score,
          role_title: m.role.title.slice(0, 200),
          startup_name: m.role.startup.name.slice(0, 200),
          matched_skills: m.matchedSkills.map((s) => s.slice(0, 60)),
        },
        summary: `Apply to ${m.role.title} at ${m.role.startup.name}`.slice(0, 300),
        source: 'autopilot',
      });
      if (error?.code === '23505') continue; // another run just drafted it
      if (error) throw new Error(error.message);
      run.drafted += 1;
    }
  }
  if (run.drafted) {
    const { error } = await db.rpc('create_notification', {
      p_user_id: profileId,
      p_type: 'ai_drafts_ready',
      p_title: run.drafted === 1 ? 'An application is ready for you to check' : `${run.drafted} applications are ready for you to check`,
      p_body: 'AI wrote these for roles that match your skills. Nothing is sent until you approve it.',
      p_data: { link: '/automation' },
    });
    if (error) console.error('[autopilot] notification failed', error.message);
  }
  if (!run.sent && !run.drafted) run.reason = 'note_failed';
  return run;
}

/** The daily run: people with auto-apply on who haven't had a run today, oldest first. */
export async function runAutopilotForAll(db: SupabaseClient, deadline: number): Promise<{ people: number; sent: number; drafted: number; failed: number }> {
  const totals = { people: 0, sent: 0, drafted: 0, failed: 0 };
  const cutoff = new Date(Date.now() - 20 * 3_600_000).toISOString();
  const { data, error } = await db
    .from('ai_settings')
    .select('profile_id')
    .neq('apply_mode', 'off')
    .or(`apply_last_run_at.is.null,apply_last_run_at.lt.${cutoff}`)
    .order('apply_last_run_at', { ascending: true, nullsFirst: true })
    .limit(200);
  if (error) throw new Error(error.message);
  const queue = (data ?? []).map((r) => r.profile_id as string);
  // Three people at a time, so one slow AI answer doesn't hold everyone up.
  await Promise.all(
    Array.from({ length: 3 }, async () => {
      for (let id = queue.shift(); id && Date.now() < deadline; id = queue.shift()) {
        try {
          const run = await runAutopilot(db, id);
          totals.people += 1;
          totals.sent += run.sent;
          totals.drafted += run.drafted;
        } catch (err) {
          totals.failed += 1;
          console.error('[autopilot] run failed', err instanceof Error ? err.message : err);
        }
      }
    }),
  );
  return totals;
}
