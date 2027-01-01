import 'server-only';

import { CHANGE_SCHEMAS, EDIT_FIELDS, onlyChanges, type EditKind, type RemoveKind } from '@/lib/automation/edits';
import { firstIssue } from '@/lib/automation/types';
import { INVESTOR_TICKET_SIZES } from '@/lib/investor-options';
import { compensationSummary } from '@/lib/talent/compensation';
import { tidyRoleTitle } from '@/lib/talent/role-validation';
import { loadFounder } from './founder-tools';
import { clip, page, refusePlaceholders, saveDraft, ToolError, unwrap, waitingDrafts, type Row, type ToolContext } from './shared';

/**
 * Suggesting changes to what is already there. Like every draft tool, these
 * only write to ai_actions; the person sees old and new side by side and
 * approves. They run with the service role, so each one is limited to the
 * person's own profile, or to the startup they own.
 */

const PROFILE_FIELDS = 'id, role, onboarding_complete, name, headline, bio, location, skills, linkedin_url, github_url, portfolio_url';
const INVESTOR_FIELDS = 'firm_name, investment_thesis, website, preferred_stages, preferred_industries, check_size_min, check_size_max';
const ROLE_FIELDS =
  'id, title, description, required_skills, commitment, location, experience_level, equity_range, status, applications_count, salary_min, salary_max, salary_currency, salary_period, pay_unpaid, created_at';

async function loadPerson({ db, conn, origin }: ToolContext): Promise<Row> {
  const me = unwrap<Row>(await db.from('profiles').select(PROFILE_FIELDS).eq('id', conn.profileId).maybeSingle());
  if (!me || me.role !== conn.role || !me.onboarding_complete) {
    throw new ToolError(`Finish setting up your account at ${origin}/home, then connect again.`);
  }
  return me;
}

/** Saves the fields that really change, next to what they say now. */
async function saveEdit(
  ctx: ToolContext,
  kind: EditKind,
  opts: { startupId: string | null; current: Row; wanted: Row; target?: Row; summary: (labels: string, changes: Row) => string },
) {
  const parsed = CHANGE_SCHEMAS[kind].safeParse(Object.fromEntries(Object.entries(opts.wanted).filter(([, v]) => v !== undefined)));
  if (!parsed.success) throw new ToolError(firstIssue(parsed.error));
  const { changes, before } = onlyChanges(opts.current, parsed.data);
  if (!Object.keys(changes).length) throw new ToolError('Nothing would change: AlloySphere already says this. Pass only the fields to change, with their new text.');
  refusePlaceholders(...Object.values(changes).flat().filter((v): v is string => typeof v === 'string'));
  await refuseSecond(ctx, [kind], opts.target);
  const labels = EDIT_FIELDS[kind].filter((f) => f.key in changes).map((f) => f.label.replace(/ \(.*/, '')).join(', ');
  const saved = await saveDraft(ctx, opts.startupId, kind, { ...opts.target, changes, before }, opts.summary(labels, changes));
  return { ...saved, fields_to_change: Object.keys(changes) };
}

/** One waiting draft per thing, so two drafts can't undo each other. */
async function refuseSecond(ctx: ToolContext, kinds: (EditKind | RemoveKind)[], target?: Row) {
  const id = Object.entries(target ?? {}).find(([k]) => k.endsWith('_id'));
  for (const kind of kinds) {
    let query = waitingDrafts(ctx, kind);
    if (id) query = query.eq(`payload->>${id[0]}`, id[1]);
    if (unwrap<Row[]>(await query.limit(1))?.length) {
      throw new ToolError('A change to this is already waiting for approval. Withdraw that draft (see list_drafts) and save one with everything in it.');
    }
  }
}

// ── Profile (every role) ────────────────────────────────────────────────

export interface ProfileArgs {
  name?: string;
  headline?: string;
  about?: string;
  location?: string;
  skills?: string[];
  linkedin?: string;
  github?: string;
  portfolio?: string;
  firm?: string;
  thesis?: string;
  website?: string;
  sectors?: string[];
  stages?: string[];
  ticket_size?: string;
}

export async function getFounderProfile(ctx: ToolContext) {
  return describeProfile(await loadPerson(ctx), ctx.origin);
}

export const describeProfile = (me: Row, origin: string) => ({
  name: me.name,
  headline: me.headline,
  about: me.bio ? clip(me.bio, 6000) : null,
  skills: me.skills ?? [],
  location: me.location,
  linkedin: me.linkedin_url,
  github: me.github_url,
  portfolio: me.portfolio_url,
  edit_profile: `${origin}/settings`,
});

export async function draftProfileEdit(ctx: ToolContext, args: ProfileArgs) {
  const me = await loadPerson(ctx);
  const investor = me.role === 'investor';
  const prefs = investor ? unwrap<Row>(await ctx.db.from('investor_profiles').select(INVESTOR_FIELDS).eq('user_id', me.id).maybeSingle()) : null;
  const ticket = INVESTOR_TICKET_SIZES.find((t) => t.label === args.ticket_size);
  return saveEdit(ctx, 'profile_edit', {
    startupId: null,
    current: { ...prefs, ...me },
    wanted: {
      name: args.name,
      headline: args.headline,
      bio: args.about,
      location: args.location,
      skills: args.skills,
      linkedin_url: args.linkedin,
      github_url: args.github,
      portfolio_url: args.portfolio,
      ...(investor
        ? {
            firm_name: args.firm,
            investment_thesis: args.thesis,
            website: args.website,
            preferred_industries: args.sectors,
            preferred_stages: args.stages,
            check_size_min: ticket?.min,
            check_size_max: ticket?.max,
          }
        : {}),
    },
    summary: (labels) => `Change your profile: ${labels}`,
  });
}

// ── Startup page, updates and roles (founders) ──────────────────────────

export async function draftStartupEdit(ctx: ToolContext, args: { name?: string; description?: string; industry?: string; stage?: string; website?: string }) {
  const { startup } = await loadFounder(ctx);
  return saveEdit(ctx, 'startup_edit', {
    startupId: startup.id,
    current: startup,
    wanted: args,
    summary: (labels) => `Change the ${clip(startup.name, 80)} page: ${labels}`,
  });
}

export async function listUpdates(ctx: ToolContext, args: { limit: number; offset: number }) {
  const { startup } = await loadFounder(ctx);
  const rows = unwrap<Row[]>(
    await ctx.db.from('startup_updates').select('id, title, content, update_type, created_at').eq('startup_id', startup.id)
      .order('created_at', { ascending: false }).limit(500),
  ) ?? [];
  return page('updates', rows.map(({ id, content, ...u }) => ({ update_id: id, ...u, content: clip(content, 6000) })), args);
}

export async function listRoles(ctx: ToolContext, args: { status: string; limit: number; offset: number }) {
  const { startup } = await loadFounder(ctx);
  let query = ctx.db.from('opportunities').select(ROLE_FIELDS).eq('startup_id', startup.id);
  if (args.status !== 'all') query = query.eq('status', args.status);
  const rows = unwrap<Row[]>(await query.order('created_at', { ascending: false }).limit(500)) ?? [];
  return page(
    'roles',
    rows.map((r) => ({
      role_id: r.id,
      title: r.title,
      status: r.status,
      commitment: r.commitment,
      location: r.location,
      skills: r.required_skills ?? [],
      experience_level: r.experience_level,
      pay: compensationSummary(r).label,
      salary_min: r.salary_min,
      salary_max: r.salary_max,
      salary_period: r.salary_period,
      unpaid: Boolean(r.pay_unpaid),
      equity_range: r.equity_range,
      applications: r.applications_count ?? 0,
      posted_at: r.created_at,
      description: clip(r.description, 6000),
    })),
    args,
  );
}

async function loadUpdate(ctx: ToolContext, id: string) {
  const { startup } = await loadFounder(ctx);
  const update = unwrap<Row>(
    await ctx.db.from('startup_updates').select('id, title, content, update_type').eq('id', id).eq('startup_id', startup.id).maybeSingle(),
  );
  if (!update) throw new ToolError('No posted update with that id. Use an update_id from list_updates.');
  return { startup, update };
}

async function loadRole(ctx: ToolContext, id: string) {
  const { startup } = await loadFounder(ctx);
  const role = unwrap<Row>(await ctx.db.from('opportunities').select(ROLE_FIELDS).eq('id', id).eq('startup_id', startup.id).maybeSingle());
  if (!role) throw new ToolError('No role with that id on this startup. Use a role_id from list_roles.');
  return { startup, role };
}

export async function draftUpdateEdit(ctx: ToolContext, args: { update_id: string; title?: string; content?: string; update_type?: string }) {
  const { startup, update } = await loadUpdate(ctx, args.update_id);
  await refuseSecond(ctx, ['update_delete'], { update_id: update.id });
  return saveEdit(ctx, 'update_edit', {
    startupId: startup.id,
    current: update,
    wanted: { title: args.title, content: args.content, update_type: args.update_type },
    target: { update_id: update.id },
    summary: () => `Change the update "${clip(update.title, 140)}"`,
  });
}

export async function draftUpdateRemoval(ctx: ToolContext, args: { update_id: string }) {
  const { startup, update } = await loadUpdate(ctx, args.update_id);
  await refuseSecond(ctx, ['update_delete', 'update_edit'], { update_id: update.id });
  return saveDraft(
    ctx,
    startup.id,
    'update_delete',
    { update_id: update.id, before: { title: update.title, content: update.content }, also_remove_post: true },
    `Delete the update "${clip(update.title, 140)}"`,
  );
}

export interface RoleArgs {
  role_id: string;
  title?: string;
  description?: string;
  commitment?: string;
  required_skills?: string[];
  location?: string;
  experience_level?: string;
  equity_range?: string;
  salary_min?: number;
  salary_max?: number;
  salary_period?: string;
  unpaid?: boolean;
  status?: string;
}

export async function draftRoleEdit(ctx: ToolContext, { role_id, unpaid, ...args }: RoleArgs) {
  const { startup, role } = await loadRole(ctx, role_id);
  await refuseSecond(ctx, ['role_delete'], { role_id: role.id });
  const paid = args.salary_min !== undefined || args.salary_max !== undefined;
  if (unpaid && paid) throw new ToolError('A role is either unpaid or has a pay range, not both.');
  const wanted: Row = { ...args };
  if (args.title !== undefined) wanted.title = tidyRoleTitle(args.title);
  if (unpaid) Object.assign(wanted, { pay_unpaid: true, salary_min: null, salary_max: null });
  else if (paid) {
    wanted.pay_unpaid = false;
    wanted.salary_period = args.salary_period ?? role.salary_period ?? 'year';
  } else if (unpaid === false) wanted.pay_unpaid = false;

  const next = { ...role, ...Object.fromEntries(Object.entries(wanted).filter(([, v]) => v !== undefined)) } as Row;
  const payTouched = paid || unpaid !== undefined || args.commitment !== undefined;
  if (payTouched && next.salary_min === null && next.salary_max === null && !next.pay_unpaid && next.commitment !== 'equity_only') {
    throw new ToolError('A role needs a pay range in rupees, or unpaid: true, or the equity_only commitment. Ask the founder.');
  }
  if (next.salary_min !== null && next.salary_max !== null && next.salary_max < next.salary_min) {
    throw new ToolError(`The maximum pay must be at least the minimum. The role now says ${compensationSummary(role).label}.`);
  }
  const title = clip(role.title, 120);
  return saveEdit(ctx, 'role_edit', {
    startupId: startup.id,
    current: role,
    wanted,
    target: { role_id: role.id, role_title: clip(role.title, 190) },
    summary: (labels, changes) => {
      const verb = { open: 'Reopen', paused: 'Pause', closed: 'Close' }[String(changes.status)];
      return verb && Object.keys(changes).length === 1 ? `${verb} the role ${title}` : `Change the role ${title}: ${labels}`;
    },
  });
}

export async function draftRoleRemoval(ctx: ToolContext, args: { role_id: string }) {
  const { startup, role } = await loadRole(ctx, args.role_id);
  await refuseSecond(ctx, ['role_delete', 'role_edit'], { role_id: role.id });
  const { count, error } = await ctx.db.from('applications').select('id', { count: 'exact', head: true }).eq('opportunity_id', role.id);
  if (error) throw new Error(error.message);
  const saved = await saveDraft(
    ctx,
    startup.id,
    'role_delete',
    { role_id: role.id, before: { title: role.title }, applications: count ?? 0 },
    `Delete the role ${clip(role.title, 140)}`,
  );
  return {
    ...saved,
    applications_that_would_be_deleted: count ?? 0,
    ...(count ? { tip: 'Closing the role with draft_role_edit keeps its applications. Tell the founder.' } : {}),
  };
}
