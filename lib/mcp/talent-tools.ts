import 'server-only';

import { usableNote } from '@/lib/automation/autopilot';
import { compensationSummary } from '@/lib/talent/compensation';
import { scoreRole } from '@/lib/talent/matching';
import { clip, saveDraft, ToolError, unwrap, type Row, type ToolContext } from './shared';

/**
 * The talent tools. They run with the service role, so every query here must
 * be limited to the person's own profile and applications, or to open roles at
 * public startups, which every signed-in member can already see. The only
 * table they write to is ai_actions.
 */

const ROLE_FIELDS =
  'id, title, description, required_skills, commitment, location, experience_level, salary_min, salary_max, salary_currency, salary_period, equity_range, pay_unpaid, created_at, startup:startups!inner(id, name, slug, industry, stage, description, owner_id, status, visibility)';

async function loadTalent({ db, conn, origin }: ToolContext): Promise<Row> {
  const profile = unwrap<Row>(
    await db.from('profiles').select('id, name, role, onboarding_complete, headline, bio, skills, location').eq('id', conn.profileId).maybeSingle(),
  );
  if (!profile || profile.role !== 'talent' || !profile.onboarding_complete) {
    throw new ToolError(`These tools are for talent accounts. Finish setting up your account at ${origin}/home, then connect again.`);
  }
  return profile;
}

const openRoles = ({ db }: ToolContext) =>
  db.from('opportunities').select(ROLE_FIELDS).eq('status', 'open').eq('startup.status', 'active').eq('startup.visibility', 'public');

function describeRole(ctx: ToolContext, r: Row, me: Row) {
  const match = scoreRole(r as Row & { id: string }, { skills: me.skills, headline: me.headline });
  return {
    role_id: r.id as string,
    title: r.title,
    startup: r.startup.name,
    industry: r.startup.industry,
    commitment: r.commitment,
    location: r.location,
    pay: compensationSummary(r).label,
    skills: r.required_skills ?? [],
    skill_match: match.score,
    matched_skills: match.matchedSkills,
    missing_skills: match.missingSkills,
    posted_at: r.created_at,
    page: `${ctx.origin}/opportunities/${r.id}`,
  };
}

export async function getMyProfile(ctx: ToolContext) {
  const me = await loadTalent(ctx);
  const rows = unwrap(
    await ctx.db
      .from('applications')
      .select('id, status, applied_at, founder_note, opportunity:opportunities(id, title), startup:startups(name)')
      .eq('applicant_id', me.id)
      .order('applied_at', { ascending: false })
      .limit(50),
  ) as unknown as Row[] | null;
  return {
    name: me.name,
    headline: me.headline,
    about: clip(me.bio, 3000) || null,
    skills: me.skills ?? [],
    location: me.location,
    edit_profile: `${ctx.origin}/settings`,
    applications: (rows ?? []).map((a) => ({
      role: a.opportunity?.title ?? 'A role that was removed',
      role_id: a.opportunity?.id ?? null,
      startup: a.startup?.name ?? null,
      status: a.status,
      applied_at: a.applied_at,
      founder_note: clip(a.founder_note, 1000) || null,
    })),
  };
}

export async function findRoles(ctx: ToolContext, args: { search?: string; commitment?: string; include_unpaid: boolean; limit: number }) {
  const me = await loadTalent(ctx);
  let query = openRoles(ctx);
  if (args.commitment) query = query.eq('commitment', args.commitment);
  if (!args.include_unpaid) query = query.eq('pay_unpaid', false);
  const [rolesRes, appliedRes, waitingRes] = await Promise.all([
    query.order('created_at', { ascending: false }).limit(500),
    ctx.db.from('applications').select('opportunity_id').eq('applicant_id', me.id),
    ctx.db.from('ai_actions').select('payload').eq('profile_id', me.id).eq('kind', 'job_application').eq('status', 'pending')
      .gt('expires_at', new Date().toISOString()),
  ]);
  const skip = new Set<string>([
    ...(unwrap<Row[]>(appliedRes) ?? []).map((a) => String(a.opportunity_id)),
    ...(unwrap<Row[]>(waitingRes) ?? []).map((a) => String(a.payload?.opportunity_id)),
  ]);
  const terms = (args.search ?? '').toLowerCase().split(/\s+/).filter(Boolean);
  const roles = ((unwrap(rolesRes) ?? []) as unknown as Row[])
    .filter((r) => !skip.has(r.id) && r.startup.owner_id !== me.id)
    .filter((r) => {
      const text = [r.title, r.description, r.location, r.startup.name, r.startup.industry, ...(r.required_skills ?? [])].join(' ').toLowerCase();
      return terms.every((t) => text.includes(t));
    })
    .map((r) => describeRole(ctx, r, me))
    .sort((a, b) => b.skill_match - a.skill_match || String(b.posted_at).localeCompare(String(a.posted_at)));
  return {
    note: 'Leaves out roles already applied to or waiting for approval. The skill match compares listed skills only; read the role before drafting.',
    found: roles.length,
    roles: roles.slice(0, args.limit),
  };
}

async function loadRole(ctx: ToolContext, me: Row, roleId: string): Promise<Row> {
  const role = unwrap(await openRoles(ctx).eq('id', roleId).maybeSingle()) as unknown as Row | null;
  if (!role || role.startup.owner_id === me.id) throw new ToolError('No open role with that id. Use a role_id from find_roles.');
  return role;
}

export async function readRole(ctx: ToolContext, args: { role_id: string }) {
  const me = await loadTalent(ctx);
  const role = await loadRole(ctx, me, args.role_id);
  return {
    ...describeRole(ctx, role, me),
    experience_level: role.experience_level,
    description: clip(role.description, 6000),
    about_startup: clip(role.startup.description, 3000) || null,
    startup_stage: role.startup.stage,
    startup_page: `${ctx.origin}/startup/${role.startup.slug}`,
  };
}

export async function draftApplication(ctx: ToolContext, args: { role_id: string; note: string }) {
  const me = await loadTalent(ctx);
  const role = await loadRole(ctx, me, args.role_id);
  const applied = unwrap<Row>(
    await ctx.db.from('applications').select('status').eq('opportunity_id', role.id).eq('applicant_id', me.id).maybeSingle(),
  );
  if (applied) throw new ToolError(`There is already an application for this role (${applied.status}).`);
  const note = usableNote(args.note);
  if (!note) throw new ToolError('The note is not finished. Write at least 20 characters and leave no [placeholders].');
  // An expired draft would still block a new one for the same role.
  const { error } = await ctx.db
    .from('ai_actions')
    .update({ status: 'rejected', decided_at: new Date().toISOString(), result: { expired: true } })
    .eq('profile_id', me.id).eq('kind', 'job_application').eq('status', 'pending')
    .eq('payload->>opportunity_id', role.id).lte('expires_at', new Date().toISOString());
  if (error) throw new Error(error.message);
  const match = scoreRole(role as Row & { id: string }, { skills: me.skills, headline: me.headline });
  return saveDraft(
    ctx,
    null,
    'job_application',
    {
      opportunity_id: role.id,
      note,
      match_score: match.score,
      role_title: clip(role.title, 190),
      startup_name: clip(role.startup.name, 190),
      matched_skills: match.matchedSkills.map((s) => s.slice(0, 60)),
    },
    `Apply to ${role.title} at ${role.startup.name}`,
  );
}
