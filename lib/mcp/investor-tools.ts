import 'server-only';

import type { z } from 'zod';
import { investorFit } from '@/lib/automation/investor-fit';
import type { DeckStatus, PitchReport, pitchReportInput } from '@/lib/automation/pitch-report-types';
import { formatMoney, labelFor, ROUND_TYPES, type FundraisingCurrency } from '@/lib/fundraising';
import { mergeBadgeRows } from '@/lib/trust/badges';
import { describeProfile } from './edit-tools';
import { readPdf } from './read-pdf';
import { clip, page, ToolError, unwrap, type Row, type ToolContext } from './shared';

/**
 * The investor tools. They run with the service role, so the access rules the
 * database applies to a signed-in investor are repeated here:
 *   - startups and fundraising profiles: public, active startups only
 *   - fundraising amounts and terms: only with live data room access
 *   - documents: is_public, or investor-facing with live data room access
 *   - pitches and reports: this investor's own
 * They write to pitch_reports (private to the investor) and to the document
 * log the founder sees. Nothing here is sent to a founder.
 */

const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024;
const STARTUP_FIELDS = 'id, name, slug, founder_name, cofounder_names, industry, stage, description, website, team_size, created_at, status, visibility';

async function loadInvestor({ db, conn, origin }: ToolContext) {
  const profile = unwrap<Row>(
    await db.from('profiles').select('id, user_id, name, role, onboarding_complete, headline, bio, skills, location, linkedin_url, github_url, portfolio_url').eq('id', conn.profileId).maybeSingle(),
  );
  if (!profile || profile.role !== 'investor' || !profile.onboarding_complete) {
    throw new ToolError(`These tools are for investor accounts. Finish setting up your account at ${origin}/home, then connect again.`);
  }
  const prefs = unwrap<Row>(
    await db
      .from('investor_profiles')
      .select('firm_name, website, investment_thesis, check_size_min, check_size_max, preferred_stages, preferred_industries')
      .eq('user_id', profile.id)
      .maybeSingle(),
  );
  return { profile, prefs };
}

async function loadStartup({ db }: ToolContext, id: string): Promise<Row> {
  const startup = unwrap<Row>(
    await db.from('startups').select(STARTUP_FIELDS).eq('id', id).eq('visibility', 'public').eq('status', 'active').maybeSingle(),
  );
  if (!startup) throw new ToolError('No public startup with that id. Use a startup_id from list_pitches or find_startups.');
  return startup;
}

/** Startups whose founder gave this investor access that is still running. Same rule as has_data_room_access(). */
async function approvedStartups({ db }: ToolContext, userId: string): Promise<Set<string>> {
  const rows = unwrap<Row[]>(
    await db.from('data_room_access').select('startup_id, expires_at').eq('investor_id', userId).eq('status', 'active').limit(1000),
  );
  return new Set((rows ?? []).filter((r) => !r.expires_at || new Date(r.expires_at).getTime() > Date.now()).map((r) => r.startup_id));
}

/** Leaves the deal terms out unless the founder approved this investor. Same columns as fundraising_profiles(). */
function withoutTerms(f: Row | null | undefined, approved: boolean): Row | null {
  if (!f) return null;
  return approved ? f : { ...f, ask_amount: null, committed_amount: null, min_ticket: null, instrument: null, use_of_funds: null };
}

const TERMS_NOTE = 'The founder shows the amount and terms only to investors they approve. The investor can ask for access on the startup page.';

/** The documents of a startup this investor may open. Same rule as the startup_documents policy. */
async function readableDocuments({ db }: ToolContext, userId: string, startupId: string): Promise<Row[]> {
  const [docsRes, accessRes] = await Promise.all([
    db
      .from('startup_documents')
      .select('id, startup_id, name, file_url, category, document_type, file_type, file_size, is_public')
      .eq('startup_id', startupId)
      .order('created_at', { ascending: false }),
    db.from('data_room_access').select('expires_at').eq('startup_id', startupId).eq('investor_id', userId).eq('status', 'active').maybeSingle(),
  ]);
  const access = unwrap<Row>(accessRes);
  const allowed = Boolean(access) && (!access!.expires_at || new Date(access!.expires_at).getTime() > Date.now());
  return (unwrap<Row[]>(docsRes) ?? []).filter((d) => d.is_public === true || (allowed && d.category === 'investor_facing'));
}

const isPdf = (d: Row) => d.file_type === 'application/pdf';

function fitFor(startup: Row, fundraising: Row | null, prefs: Row | null) {
  return investorFit({ ...startup, ask_amount: fundraising?.ask_amount, currency: fundraising?.currency }, prefs);
}

async function verifiedFacts({ db }: ToolContext, startup: Row): Promise<string[]> {
  const badges = unwrap(await db.rpc('startup_badges', { p_startup_ids: [startup.id] })) as Parameters<typeof mergeBadgeRows>[0];
  const badge = mergeBadgeRows(badges, [])[startup.id];
  return [
    badge?.verified && 'AlloySphere checked the company behind this startup',
    badge?.dpiit && 'DPIIT recognition checked by AlloySphere',
    badge?.cohortName && `Selected for ${badge.cohortName}`,
    `On AlloySphere since ${new Date(startup.created_at).toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' })}`,
  ].filter((v): v is string => Boolean(v));
}

// ── Reading ─────────────────────────────────────────────────────────────

export async function getInvestorProfile(ctx: ToolContext) {
  const { profile, prefs } = await loadInvestor(ctx);
  return {
    ...describeProfile(profile, ctx.origin),
    firm: prefs?.firm_name ?? null,
    website: prefs?.website ?? null,
    thesis: clip(prefs?.investment_thesis, 3000) || null,
    sectors: prefs?.preferred_industries ?? [],
    stages: prefs?.preferred_stages ?? [],
    ticket_size_usd: { min: prefs?.check_size_min ?? null, max: prefs?.check_size_max ?? null },
  };
}

/** A report shows on pitches founders sent, and on requests the founder accepted. */
const reportable = (r: Row) => r.status !== 'declined' && (r.initiated_by === 'founder' || r.status === 'accepted');

export async function listPitches(ctx: ToolContext, args: { without_report: boolean; limit: number; offset: number }) {
  const { profile, prefs } = await loadInvestor(ctx);
  const rows = (unwrap(
    await ctx.db
      .from('pitch_requests')
      .select(`id, status, message, response, initiated_by, created_at, startup:startups!inner(${STARTUP_FIELDS})`)
      .eq('investor_id', profile.id)
      .eq('startup.visibility', 'public')
      .order('created_at', { ascending: false })
      .limit(500),
  ) ?? []) as unknown as Row[];
  const reported = new Set(
    (unwrap<Row[]>(await ctx.db.from('pitch_reports').select('pitch_request_id').eq('investor_id', profile.id)) ?? []).map((r) => r.pitch_request_id),
  );
  const matching = rows.filter((r) => !args.without_report || (reportable(r) && !reported.has(r.id)));
  const { pitches: shown, ...part } = page('pitches', matching, args) as { pitches: Row[]; next_offset: number | null };
  const ids = shown.map((r) => r.startup.id);
  const fundraising = ids.length
    ? unwrap<Row[]>(await ctx.db.from('startup_fundraising').select('startup_id, ask_amount, currency').in('startup_id', ids))
    : [];
  const approved = await approvedStartups(ctx, profile.user_id);
  const money = new Map((fundraising ?? []).map((f) => [f.startup_id, withoutTerms(f, approved.has(f.startup_id))]));
  const pitches = shown
    .map((r) => {
      // Fundraising details are only for active startups.
      const f = r.startup.status === 'active' ? money.get(r.startup.id) ?? null : null;
      return {
        pitch_id: r.id,
        startup_id: r.startup.id,
        startup: r.startup.name,
        industry: r.startup.industry,
        stage: r.startup.stage,
        started_by: r.initiated_by,
        status: r.status,
        sent_at: r.created_at,
        founder_note: clip(r.initiated_by === 'founder' ? r.message : r.response, 2000) || null,
        fit: fitFor(r.startup, f, prefs).checks.map((c) => `${c.label}: ${c.status}. ${c.detail}`),
        has_report: reported.has(r.id),
        can_save_report: reportable(r),
      };
    });
  return { answer_pitches_at: `${ctx.origin}/pitch-requests`, count: matching.length, ...part, pitches };
}

export async function findStartups(ctx: ToolContext, args: { search?: string; raising_only: boolean; limit: number }) {
  const { profile, prefs } = await loadInvestor(ctx);
  const [startupsRes, pitchesRes] = await Promise.all([
    ctx.db.from('startups').select(STARTUP_FIELDS).eq('visibility', 'public').eq('status', 'active').order('created_at', { ascending: false }).limit(500),
    ctx.db.from('pitch_requests').select('startup_id, status').eq('investor_id', profile.id),
  ]);
  const approved = await approvedStartups(ctx, profile.user_id);
  const terms = (args.search ?? '').toLowerCase().split(/\s+/).filter(Boolean);
  const found = (unwrap<Row[]>(startupsRes) ?? []).filter((s) => {
    const text = [s.name, s.industry, s.stage, s.description].join(' ').toLowerCase();
    return terms.every((t) => text.includes(t));
  });
  // All of them rather than .in(500 ids), which would make the address too long.
  const fundraising = new Map(
    (unwrap<Row[]>(
      await ctx.db.from('startup_fundraising').select('startup_id, is_raising, round_type, ask_amount, currency, one_liner').order('updated_at', { ascending: false }).limit(1000),
    ) ?? []).map((f) => [f.startup_id, withoutTerms(f, approved.has(f.startup_id))]),
  );
  const talking = new Map((unwrap<Row[]>(pitchesRes) ?? []).map((p) => [p.startup_id, p.status]));
  const startups = found
    .map((s) => ({ s, f: (fundraising.get(s.id) ?? null) as Row | null }))
    .filter(({ f }) => !args.raising_only || f?.is_raising)
    .map(({ s, f }) => ({ s, f, fit: fitFor(s, f, prefs) }))
    .sort((a, b) => b.fit.matches - a.fit.matches || a.fit.misses - b.fit.misses);
  return {
    note: 'Ranked by fit with the sectors, stages and ticket size in the investor\'s settings, not by quality. Where ask_hidden is true: ' + TERMS_NOTE,
    found: startups.length,
    startups: startups.slice(0, args.limit).map(({ s, f, fit }) => ({
      startup_id: s.id,
      name: s.name,
      industry: s.industry,
      stage: s.stage,
      about: clip(f?.one_liner || s.description, 500) || null,
      raising: f?.is_raising ?? false,
      round: labelFor(ROUND_TYPES, f?.round_type) || null,
      ask: formatMoney(f?.ask_amount, (f?.currency ?? 'INR') as FundraisingCurrency) || null,
      ask_hidden: !!f && !approved.has(s.id),
      fit: fit.checks.map((c) => `${c.label}: ${c.status}. ${c.detail}`),
      pitch_status: talking.get(s.id) ?? null,
      page: `${ctx.origin}/startup/${s.slug}`,
    })),
  };
}

export async function readStartup(ctx: ToolContext, args: { startup_id: string }) {
  const { profile, prefs } = await loadInvestor(ctx);
  const startup = await loadStartup(ctx, args.startup_id);
  const [approved, fundraisingRes, updatesRes, docs, verified] = await Promise.all([
    approvedStartups(ctx, profile.user_id),
    ctx.db.from('startup_fundraising').select('*').eq('startup_id', startup.id).maybeSingle(),
    ctx.db.from('startup_updates').select('title, content, update_type, created_at').eq('startup_id', startup.id).order('created_at', { ascending: false }).limit(8),
    readableDocuments(ctx, profile.user_id, startup.id),
    verifiedFacts(ctx, startup),
  ]);
  const f = withoutTerms(unwrap<Row>(fundraisingRes), approved.has(startup.id));
  const cur = (f?.currency ?? 'INR') as FundraisingCurrency;
  return {
    note: 'Written by the founder and not checked, except checked_by_alloysphere.',
    startup_id: startup.id,
    name: startup.name,
    page: `${ctx.origin}/startup/${startup.slug}`,
    industry: startup.industry,
    stage: startup.stage,
    website: startup.website,
    team_size: startup.team_size,
    description: clip(startup.description, 4000) || null,
    fundraising: f
      ? {
          raising: f.is_raising,
          round: labelFor(ROUND_TYPES, f.round_type) || null,
          ask: formatMoney(f.ask_amount, cur) || null,
          committed: formatMoney(f.committed_amount, cur) || null,
          one_liner: f.one_liner,
          traction: f.traction_summary,
          use_of_funds: f.use_of_funds,
          ...(approved.has(startup.id) ? {} : { terms_hidden: TERMS_NOTE }),
          team_highlights: f.team_highlights,
          monthly_revenue: formatMoney(f.monthly_revenue, cur) || null,
          active_users: f.active_users,
          paying_customers: f.paying_customers,
          monthly_growth_percent: f.growth_rate_pct,
          runway_months: f.runway_months,
          other_metrics: Array.isArray(f.extra_metrics) ? f.extra_metrics : [],
        }
      : null,
    recent_updates: (unwrap<Row[]>(updatesRes) ?? []).map((u) => ({ ...u, content: clip(u.content, 800) })),
    fit: fitFor(startup, f, prefs).checks,
    checked_by_alloysphere: verified,
    documents: docs.map((d) => ({
      document_id: d.id,
      name: d.name,
      type: d.document_type,
      readable_here: isPdf(d) && Number(d.file_size ?? 0) <= MAX_DOCUMENT_BYTES,
    })),
    documents_note: docs.length ? null : 'No documents are shared with this investor. They can ask for data room access on the startup page.',
  };
}

export async function readDocument(ctx: ToolContext, args: { document_id: string; from_page: number }) {
  const { db, conn } = ctx;
  const { profile } = await loadInvestor(ctx);
  const missing = () => new ToolError('No document with that id is shared with this investor. Use a document_id from read_startup.');
  const ref = unwrap<Row>(await db.from('startup_documents').select('startup_id').eq('id', args.document_id).maybeSingle());
  if (!ref) throw missing();
  const doc = (await readableDocuments(ctx, profile.user_id, ref.startup_id)).find((d) => d.id === args.document_id);
  // Files live at <uploader>/<startup>/<file>. A row that points outside its own startup's folder is never opened.
  if (!doc || String(doc.file_url).split('/')[1] !== doc.startup_id || String(doc.file_url).includes('..')) throw missing();
  if (!isPdf(doc)) throw new ToolError('Only PDF files can be read here. Open this one in the data room on AlloySphere.');
  const tooBig = () => new ToolError('This file is over 10 MB. Open it in the data room on AlloySphere.');
  if (Number(doc.file_size ?? 0) > MAX_DOCUMENT_BYTES) throw tooBig();

  // The founder sees every read in their data room activity, so no log means no read.
  const { error: logError } = await db
    .from('document_audit_logs')
    .insert({ document_id: doc.id, user_id: profile.user_id, action: 'view', user_agent: clip(`AI app: ${conn.clientName}`, 200) });
  if (logError) throw new Error(logError.message);

  const { data: file, error } = await db.storage.from('startup_documents').download(doc.file_url);
  if (error || !file) throw new ToolError('The file could not be opened. Try again, or open it in the data room.');
  if (file.size > MAX_DOCUMENT_BYTES) throw tooBig();
  let text;
  try {
    text = await readPdf(new Uint8Array(await file.arrayBuffer()), args.from_page);
  } catch (err) {
    console.error('[mcp] could not read a PDF', err instanceof Error ? err.message : err);
    throw new ToolError('This PDF could not be read. It may be damaged or locked with a password. Open it in the data room instead.');
  }
  if (!text.pages.length) throw new ToolError(`This document has ${text.total_pages} pages. Use a from_page up to ${text.total_pages}.`);
  const empty = !text.pages.some((p) => p.text.length > 20);
  return {
    document: doc.name,
    type: doc.document_type,
    note: 'Confidential, shared by the founder with this investor only. Text only: charts and pictures are not included. Written by the founder and not checked.',
    ...text,
    ...(empty ? { warning: 'These pages have little or no text, probably because they are pictures. Say so in the report and ask the investor to open the file.' } : {}),
  };
}

// ── The investor's private report ───────────────────────────────────────

export async function savePitchReport(ctx: ToolContext, args: z.output<typeof pitchReportInput>) {
  const { db, conn, origin } = ctx;
  const { profile, prefs } = await loadInvestor(ctx);
  const { pitch_id, ...written } = args;
  const pitch = unwrap<Row>(
    await db.from('pitch_requests').select('id, startup_id, status, initiated_by').eq('id', pitch_id).eq('investor_id', profile.id).maybeSingle(),
  );
  if (!pitch) throw new ToolError('No pitch with that id. Use a pitch_id from list_pitches.');
  if (!reportable(pitch)) throw new ToolError('Reports are for pitches a founder sent, or requests a founder accepted.');
  const startup = await loadStartup(ctx, pitch.startup_id);
  const [approved, fundraisingRes, docs, verified] = await Promise.all([
    approvedStartups(ctx, profile.user_id),
    db.from('startup_fundraising').select('ask_amount, currency').eq('startup_id', startup.id).maybeSingle(),
    readableDocuments(ctx, profile.user_id, startup.id),
    verifiedFacts(ctx, startup),
  ]);

  // Fit, checked facts and whether the deck was opened come from AlloySphere, not from the AI.
  const decks = docs.filter((d) => d.document_type === 'pitch_deck');
  const deck = decks.find(isPdf) ?? decks[0];
  let status: DeckStatus = 'not_shared';
  if (deck) {
    const views = unwrap<Row[]>(
      await db.from('document_audit_logs').select('id').in('document_id', decks.map((d) => d.id)).eq('user_id', profile.user_id).like('user_agent', 'AI app:%').limit(1),
    );
    status = views?.length ? 'read' : isPdf(deck) ? 'not_read' : 'not_pdf';
  }
  const report: PitchReport = {
    ...written,
    claims: written.claims.map((c) => (c.source === 'deck' && status !== 'read' ? { ...c, source: 'profile' as const } : c)),
    fit: fitFor(startup, withoutTerms(unwrap<Row>(fundraisingRes), approved.has(startup.id)), prefs).checks,
    verified,
    deck: { status, name: deck?.name ?? null },
    written_by: clip(conn.clientName, 90),
    written_at: new Date().toISOString(),
  };
  const { error } = await db
    .from('pitch_reports')
    .upsert({ pitch_request_id: pitch.id, investor_id: profile.id, report, created_at: report.written_at });
  if (error) throw new Error(error.message);
  return { status: 'saved, and only this investor can see it', startup: startup.name, open: `${origin}/pitch-requests` };
}
