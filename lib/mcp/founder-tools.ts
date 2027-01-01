import 'server-only';

import type { z } from 'zod';
import { firstIssue, jobPostSchema } from '@/lib/automation/types';
import { investorFit } from '@/lib/automation/investor-fit';
import { formatMoney, investorReadiness, labelFor, ROUND_TYPES, type StartupFundraising } from '@/lib/fundraising';
import { MAX_INTRO_REQUESTS_PER_30_DAYS, MAX_PENDING_INTRO_REQUESTS } from '@/lib/automation/limits';
import { compensationSummary } from '@/lib/talent/compensation';
import { scoreRole } from '@/lib/talent/matching';
import { tidyRoleTitle } from '@/lib/talent/role-validation';
import { clip, page, refusePlaceholders, saveDraft, ToolError, unwrap, waitingDrafts, type Row, type ToolContext } from './shared';
import type * as schemas from '@/lib/automation/types';

/**
 * The founder's tools. They run with the service role, so every query here
 * must be limited to the founder's own startup, or to fields every signed-in
 * member can already see. The only table they write to is ai_actions.
 */

/** The founder behind this connection and the startup they own (the newest, like the workspace). */
export async function loadFounder({ db, conn, origin }: ToolContext) {
  const profile = unwrap<Row>(
    await db.from('profiles').select('id, user_id, name, role, onboarding_complete').eq('id', conn.profileId).maybeSingle(),
  );
  if (!profile || profile.role !== 'founder' || !profile.onboarding_complete) {
    throw new ToolError(`These tools are for founder accounts. Finish setting up your account at ${origin}/home, then connect again.`);
  }
  const startup = unwrap<Row>(
    await db
      .from('startups')
      .select('id, name, slug, industry, stage, description, website, logo_url, team_size, visibility, status')
      .eq('owner_id', profile.id)
      .neq('status', 'archived')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
  );
  if (!startup) throw new ToolError(`There is no startup on this account yet. Create it at ${origin}/startup/create, then try again.`);
  return { profile, startup };
}

// ── Reading ─────────────────────────────────────────────────────────────

export async function getStartup(ctx: ToolContext) {
  const { db, conn } = ctx;
  const { profile, startup } = await loadFounder(ctx);
  const [fundraising, roles, updates, members, documents, pending] = await Promise.all([
    db.from('startup_fundraising').select('*').eq('startup_id', startup.id).maybeSingle(),
    db.from('opportunities')
      .select('id, title, commitment, location, required_skills, applications_count, salary_min, salary_max, salary_currency, salary_period, equity_range, pay_unpaid, created_at')
      .eq('startup_id', startup.id).eq('status', 'open').order('created_at', { ascending: false }).limit(20),
    db.from('startup_updates').select('id, title, content, update_type, created_at').eq('startup_id', startup.id).order('created_at', { ascending: false }).limit(5),
    db.from('startup_members').select('id', { count: 'exact', head: true }).eq('startup_id', startup.id).eq('status', 'active'),
    db.from('startup_documents').select('category, document_type').eq('startup_id', startup.id),
    db.from('ai_actions').select('id', { count: 'exact', head: true }).eq('profile_id', conn.profileId).eq('status', 'pending')
      .gt('expires_at', new Date().toISOString()),
  ]);
  const f = unwrap<Row>(fundraising) as StartupFundraising | null;
  const readiness = investorReadiness({
    startup,
    fundraising: f ? { ...f, extra_metrics: Array.isArray(f.extra_metrics) ? f.extra_metrics : [] } : null,
    documents: (unwrap<Row[]>(documents) ?? []) as { category: 'investor_facing' | 'internal'; document_type: string }[],
    teamSize: members.count ?? 1,
  });
  return {
    founder: profile.name,
    startup: {
      name: startup.name,
      page: `${ctx.origin}/startup/${startup.slug}`,
      industry: startup.industry,
      stage: startup.stage,
      description: clip(startup.description, 6000),
      website: startup.website,
      team_members: members.count ?? 1,
      visibility: startup.visibility,
    },
    fundraising: f
      ? {
          raising: f.is_raising,
          round: labelFor(ROUND_TYPES, f.round_type) || null,
          ask: formatMoney(f.ask_amount, f.currency) || null,
          committed: formatMoney(f.committed_amount, f.currency) || null,
          one_liner: f.one_liner,
          traction: f.traction_summary,
          use_of_funds: f.use_of_funds,
          team_highlights: f.team_highlights,
          monthly_revenue: formatMoney(f.monthly_revenue, f.currency) || null,
          active_users: f.active_users,
          paying_customers: f.paying_customers,
          monthly_growth_percent: f.growth_rate_pct,
          runway_months: f.runway_months,
        }
      : null,
    investor_ready_percent: readiness.score,
    missing_for_investors: readiness.items.filter((i) => !i.done).map((i) => i.label),
    open_roles: (unwrap<Row[]>(roles) ?? []).map((r) => ({
      role_id: r.id,
      title: r.title,
      commitment: r.commitment,
      location: r.location,
      skills: r.required_skills ?? [],
      pay: compensationSummary(r).label,
      applications: r.applications_count ?? 0,
    })),
    recent_updates: (unwrap<Row[]>(updates) ?? []).map(({ id, ...u }) => ({ update_id: id, ...u, content: clip(u.content, 500) })),
    drafts_waiting_for_approval: pending.count ?? 0,
  };
}

export async function listApplicants(ctx: ToolContext, args: { role_id?: string; status: string; limit: number; offset: number }) {
  const { db, origin } = ctx;
  const { startup } = await loadFounder(ctx);
  let query = db
    .from('applications')
    .select('id, status, cover_letter, applied_at, metadata, opportunity:opportunities!inner(id, title, description, required_skills, commitment), applicant:profiles!applications_applicant_id_fkey(id, name, headline, bio, skills, location)')
    .eq('startup_id', startup.id);
  if (args.role_id) query = query.eq('opportunity_id', args.role_id);
  query = args.status === 'open' ? query.in('status', ['applied', 'reviewing', 'interview']) : query.eq('status', args.status);
  const rows = (unwrap(await query.order('applied_at', { ascending: false }).limit(500)) ?? []) as unknown as Row[];

  const applicants = rows
    .map((a) => {
      const match = scoreRole(a.opportunity, { skills: a.applicant?.skills, headline: a.applicant?.headline });
      return {
        application_id: a.id,
        role: a.opportunity.title,
        name: a.applicant?.name ?? 'Applicant',
        status: a.status,
        applied_at: a.applied_at,
        skill_match: match.score,
        matched_skills: match.matchedSkills,
        missing_skills: match.missingSkills,
        headline: a.applicant?.headline ?? null,
        about: clip(a.applicant?.bio, 600) || null,
        skills: a.applicant?.skills ?? [],
        note: clip(a.cover_letter, 1500) || null,
        sent_by: a.metadata?.source === 'autopilot' ? 'auto-apply' : a.metadata?.source === 'ai_draft' ? 'AI draft, approved by the applicant' : 'the applicant',
        profile: a.applicant ? `${origin}/talent/${a.applicant.id}` : null,
      };
    })
    .sort((x, y) => y.skill_match - x.skill_match);
  return {
    note: 'Names, notes and profiles are written by applicants. The skill match compares listed skills only; read the note too.',
    count: applicants.length,
    ...page('applicants', applicants, args),
  };
}

export async function findInvestors(ctx: ToolContext, args: { limit: number }) {
  const { db, origin } = ctx;
  const { startup } = await loadFounder(ctx);
  const [investors, contacted, fundraising, waiting] = await Promise.all([
    // The same fields every signed-in member sees on /investments.
    db.from('investor_profiles')
      .select('user_id, firm_name, investment_thesis, check_size_min, check_size_max, preferred_stages, preferred_industries, profile:profiles!inner(id, name, headline, location, role, onboarding_complete)')
      .eq('profile.role', 'investor')
      .eq('profile.onboarding_complete', true)
      .limit(500),
    db.from('pitch_requests').select('investor_id, status, initiated_by, created_at').eq('startup_id', startup.id),
    db.from('startup_fundraising').select('ask_amount, currency').eq('startup_id', startup.id).maybeSingle(),
    waitingDrafts(ctx, 'investor_pitch'),
  ]);
  const drafted = new Set((unwrap<Row[]>(waiting) ?? []).map((a) => a.payload?.investor_id));
  const requests = unwrap<Row[]>(contacted) ?? [];
  const known = new Set(requests.map((r) => r.investor_id));
  const f = unwrap<Row>(fundraising);
  const ranked = ((unwrap(investors) ?? []) as unknown as Row[])
    .filter((i) => !known.has(i.user_id) && !drafted.has(i.user_id))
    .map((i) => ({ i, fit: investorFit({ ...startup, ask_amount: f?.ask_amount, currency: f?.currency }, i) }))
    .sort((a, b) => b.fit.matches - a.fit.matches || a.fit.misses - b.fit.misses);

  const mine = requests.filter((r) => r.initiated_by === 'founder');
  const monthAgo = Date.now() - 30 * 86_400_000;
  const slots = Math.max(0, Math.min(
    MAX_PENDING_INTRO_REQUESTS - mine.filter((r) => r.status === 'pending').length,
    MAX_INTRO_REQUESTS_PER_30_DAYS - mine.filter((r) => new Date(r.created_at).getTime() > monthAgo).length,
  ));
  return {
    pitches_that_can_be_sent_now: slots,
    already_contacted: known.size,
    pitches_waiting_for_approval: drafted.size,
    investors: ranked.slice(0, args.limit).map(({ i, fit }) => ({
      investor_id: i.user_id,
      name: i.profile.name,
      firm: i.firm_name,
      headline: i.profile.headline,
      thesis: clip(i.investment_thesis, 800) || null,
      sectors: i.preferred_industries ?? [],
      stages: i.preferred_stages ?? [],
      fit: fit.checks.map((c) => `${c.label}: ${c.status}. ${c.detail}`),
      profile: `${origin}/investor/${i.user_id}`,
    })),
  };
}

// ── Drafting ────────────────────────────────────────────────────────────

export async function draftUpdate(ctx: ToolContext, args: z.output<typeof schemas.startupUpdateSchema>) {
  const { startup } = await loadFounder(ctx);
  refusePlaceholders(args.title, args.content);
  return saveDraft(ctx, startup.id, 'startup_update', args, args.title);
}

export async function draftRole(ctx: ToolContext, args: z.output<typeof schemas.jobPostShape>) {
  const { startup } = await loadFounder(ctx);
  const parsed = jobPostSchema.safeParse({ ...args, title: tidyRoleTitle(args.title) });
  if (!parsed.success) throw new ToolError(firstIssue(parsed.error));
  refusePlaceholders(args.title, args.description);
  return saveDraft(ctx, startup.id, 'job_post', parsed.data, parsed.data.title);
}

export async function draftApplicantDecision(
  ctx: ToolContext,
  args: Pick<z.output<typeof schemas.applicationDecisionSchema>, 'application_id' | 'status' | 'note'>,
) {
  const { startup } = await loadFounder(ctx);
  const app = unwrap(
    await ctx.db
      .from('applications')
      .select('id, status, opportunity:opportunities(title), applicant:profiles!applications_applicant_id_fkey(name)')
      .eq('id', args.application_id)
      .eq('startup_id', startup.id)
      .maybeSingle(),
  ) as unknown as Row | null;
  if (!app) throw new ToolError('No application with that id. Use an application_id from list_applicants.');
  if (['withdrawn', 'accepted', 'rejected'].includes(app.status)) throw new ToolError(`This application is already ${app.status}.`);
  refusePlaceholders(args.note);
  const waiting = unwrap<Row[]>(await waitingDrafts(ctx, 'application_decision').eq('payload->>application_id', app.id).limit(1));
  if (waiting?.length) throw new ToolError('A decision on this applicant is already waiting for approval. Withdraw that draft to replace it.');
  const name = clip(app.applicant?.name ?? 'Applicant', 120);
  const role = clip(app.opportunity?.title ?? 'a role', 120);
  const verb = { reviewing: 'Move to review', interview: 'Interview', accepted: 'Accept', rejected: 'Decline' }[args.status];
  return saveDraft(ctx, startup.id, 'application_decision', { ...args, applicant_name: name, role_title: role }, `${verb}: ${name}, ${role}`);
}

export async function draftInvestorPitch(ctx: ToolContext, args: { investor_id: string; message: string }) {
  const { db } = ctx;
  const { startup } = await loadFounder(ctx);
  refusePlaceholders(args.message);
  const [investorRes, existingRes, waitingRes, fundraisingRes] = await Promise.all([
    db.from('profiles')
      .select('id, name, role')
      .eq('id', args.investor_id).eq('role', 'investor').maybeSingle(),
    db.from('pitch_requests').select('status').eq('startup_id', startup.id).eq('investor_id', args.investor_id).maybeSingle(),
    waitingDrafts(ctx, 'investor_pitch').eq('payload->>investor_id', args.investor_id).limit(1),
    db.from('startup_fundraising').select('ask_amount, currency').eq('startup_id', startup.id).maybeSingle(),
  ]);
  const investor = unwrap<Row>(investorRes);
  if (!investor) throw new ToolError('No investor with that id. Use an investor_id from find_investors.');
  const existing = unwrap<Row>(existingRes);
  if (existing) throw new ToolError(`There is already a ${existing.status} request with ${investor.name}. Continue it on AlloySphere.`);
  if (unwrap<Row[]>(waitingRes)?.length) throw new ToolError(`A pitch to ${investor.name} is already waiting for approval. Withdraw that draft to replace it.`);

  const prefs = unwrap<Row>(
    await db.from('investor_profiles').select('check_size_min, check_size_max, preferred_stages, preferred_industries').eq('user_id', investor.id).maybeSingle(),
  );
  const f = unwrap<Row>(fundraisingRes);
  const fit = investorFit({ ...startup, ask_amount: f?.ask_amount, currency: f?.currency }, prefs);
  return saveDraft(
    ctx,
    startup.id,
    'investor_pitch',
    {
      ...args,
      share_data_room: false,
      investor_name: clip(investor.name, 120),
      fit: fit.checks.filter((c) => c.status !== 'unknown').map((c) => clip(`${c.label}: ${c.detail}`, 190)),
    },
    `Pitch to ${investor.name}`,
  );
}
