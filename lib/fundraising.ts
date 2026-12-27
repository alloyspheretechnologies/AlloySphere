/**
 * Investor-ready profile: types, labels, money formatting and the readiness
 * checklist. Pure module (no I/O) so it is easy to test.
 */

export type FundraisingCurrency = 'INR' | 'USD';
export type FundraisingVisibility = 'signed_in' | 'investors';

export interface ExtraMetric {
  label: string;
  value: string;
}

export interface StartupFundraising {
  startup_id: string;
  is_raising: boolean;
  round_type: string | null;
  instrument: string | null;
  currency: FundraisingCurrency;
  ask_amount: number | null;
  committed_amount: number | null;
  min_ticket: number | null;
  one_liner: string | null;
  traction_summary: string | null;
  use_of_funds: string | null;
  team_highlights: string | null;
  monthly_revenue: number | null;
  active_users: number | null;
  paying_customers: number | null;
  growth_rate_pct: number | null;
  runway_months: number | null;
  extra_metrics: ExtraMetric[];
  founded_year: number | null;
  location: string | null;
  visibility: FundraisingVisibility;
  /** False when the deal terms (ask, committed, minimum, instrument, use of funds) are held back from this reader. */
  terms_visible?: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface StartupDocument {
  id: string;
  startup_id: string;
  uploaded_by: string;
  name: string;
  file_url: string;
  category: 'investor_facing' | 'internal';
  document_type: string;
  file_size: number | null;
  file_type: string | null;
  is_public: boolean;
  created_at: string;
}

export const ROUND_TYPES = [
  { value: 'pre_seed', label: 'Pre-seed' },
  { value: 'seed', label: 'Seed' },
  { value: 'pre_series_a', label: 'Pre-Series A' },
  { value: 'series_a', label: 'Series A' },
  { value: 'series_b', label: 'Series B' },
  { value: 'bridge', label: 'Bridge' },
  { value: 'grant', label: 'Grant' },
  { value: 'other', label: 'Other' },
] as const;

export const INSTRUMENTS = [
  { value: 'equity', label: 'Equity' },
  { value: 'safe', label: 'SAFE / iSAFE' },
  { value: 'convertible_note', label: 'Convertible note' },
  { value: 'ccd', label: 'CCD' },
  { value: 'ccps', label: 'CCPS' },
  { value: 'grant', label: 'Grant' },
  { value: 'undecided', label: 'Open to discuss' },
] as const;

export const DOCUMENT_TYPES = [
  { value: 'pitch_deck', label: 'Pitch deck' },
  { value: 'one_pager', label: 'One-pager' },
  { value: 'financials', label: 'Financial model / summary' },
  { value: 'business_plan', label: 'Business plan' },
  { value: 'cap_table', label: 'Cap table' },
  { value: 'product_demo', label: 'Product / demo' },
  { value: 'legal', label: 'Legal / incorporation' },
  { value: 'other', label: 'Other' },
] as const;

export const PIPELINE_STAGES = [
  { value: 'watching', label: 'Watching' },
  { value: 'contacted', label: 'Contacted' },
  { value: 'diligence', label: 'Diligence' },
  { value: 'invested', label: 'Invested' },
  { value: 'passed', label: 'Passed' },
] as const;

export type PipelineStage = (typeof PIPELINE_STAGES)[number]['value'];

export const DATA_ROOM_UPLOAD = {
  maxBytes: 20 * 1024 * 1024,
  types: [
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'image/png',
    'image/jpeg',
  ] as readonly string[],
  label: 'PDF, Word, PowerPoint, Excel, PNG or JPG',
};

export function labelFor(list: readonly { value: string; label: string }[], value: string | null | undefined): string {
  if (!value) return '';
  return list.find((o) => o.value === value)?.label ?? value.replace(/_/g, ' ');
}

/** ₹2.5 Cr, ₹40 L, ₹75,000, $1.2M, $250k. */
export function formatMoney(amount: number | null | undefined, currency: FundraisingCurrency = 'INR'): string {
  if (amount === null || amount === undefined || Number.isNaN(Number(amount))) return '';
  const v = Number(amount);
  const trim = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(n >= 10 ? 1 : 2).replace(/\.?0+$/, ''));
  if (currency === 'USD') {
    if (v >= 1_000_000) return `$${trim(v / 1_000_000)}M`;
    if (v >= 1_000) return `$${trim(v / 1_000)}k`;
    return `$${trim(v)}`;
  }
  if (v >= 1_00_00_000) return `₹${trim(v / 1_00_00_000)} Cr`;
  if (v >= 1_00_000) return `₹${trim(v / 1_00_000)} L`;
  return `₹${v.toLocaleString('en-IN')}`;
}

export function formatCount(n: number | null | undefined): string {
  if (n === null || n === undefined) return '';
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (n >= 10_000) return `${Math.round(n / 1000)}k`;
  return n.toLocaleString('en-IN');
}

/**
 * Approximate INR value, only for grouping asks into filter buckets so INR and
 * USD rounds can be filtered together. Never shown as a converted amount.
 */
export const APPROX_INR_PER_USD = 85;
export function approxInr(amount: number | null | undefined, currency: FundraisingCurrency): number | null {
  if (amount === null || amount === undefined) return null;
  return currency === 'USD' ? Number(amount) * APPROX_INR_PER_USD : Number(amount);
}

export const ASK_BUCKETS = [
  { value: 'any', label: 'Any ask', min: 0, max: Infinity },
  { value: 'lt50l', label: 'Under ₹50 L', min: 0, max: 50_00_000 },
  { value: '50l-2cr', label: '₹50 L – ₹2 Cr', min: 50_00_000, max: 2_00_00_000 },
  { value: '2cr-10cr', label: '₹2 Cr – ₹10 Cr', min: 2_00_00_000, max: 10_00_00_000 },
  { value: 'gt10cr', label: 'Over ₹10 Cr', min: 10_00_00_000, max: Infinity },
] as const;

export const TRACTION_LEVELS = [
  { value: 'any', label: 'Any traction' },
  { value: 'users', label: 'Has users' },
  { value: 'customers', label: 'Has paying customers' },
  { value: 'revenue', label: 'Has revenue' },
] as const;

export function matchesAskBucket(f: Pick<StartupFundraising, 'ask_amount' | 'currency'> | null | undefined, bucket: string): boolean {
  if (bucket === 'any') return true;
  const b = ASK_BUCKETS.find((x) => x.value === bucket);
  if (!b) return true;
  const inr = f ? approxInr(f.ask_amount, f.currency) : null;
  if (inr === null) return false;
  return inr >= b.min && inr < b.max;
}

export function matchesTraction(
  f: Pick<StartupFundraising, 'active_users' | 'paying_customers' | 'monthly_revenue'> | null | undefined,
  level: string
): boolean {
  if (level === 'any') return true;
  if (!f) return false;
  if (level === 'users') return (f.active_users ?? 0) > 0 || (f.paying_customers ?? 0) > 0;
  if (level === 'customers') return (f.paying_customers ?? 0) > 0;
  if (level === 'revenue') return (f.monthly_revenue ?? 0) > 0;
  return true;
}

/** Key metrics that have a value, in display order. */
export function keyMetrics(f: StartupFundraising | null | undefined): { label: string; value: string }[] {
  if (!f) return [];
  const out: { label: string; value: string }[] = [];
  if (f.monthly_revenue !== null && f.monthly_revenue !== undefined) {
    out.push({ label: 'Monthly revenue', value: formatMoney(f.monthly_revenue, f.currency) });
  }
  if (f.active_users !== null && f.active_users !== undefined) out.push({ label: 'Active users', value: formatCount(f.active_users) });
  if (f.paying_customers !== null && f.paying_customers !== undefined) {
    out.push({ label: 'Paying customers', value: formatCount(f.paying_customers) });
  }
  if (f.growth_rate_pct !== null && f.growth_rate_pct !== undefined) {
    out.push({ label: 'Monthly growth', value: `${Number(f.growth_rate_pct)}%` });
  }
  if (f.runway_months !== null && f.runway_months !== undefined) out.push({ label: 'Runway', value: `${f.runway_months} months` });
  for (const m of f.extra_metrics ?? []) {
    if (m?.label?.trim() && m?.value?.trim()) out.push({ label: m.label.trim(), value: m.value.trim() });
  }
  return out;
}

export interface ReadinessItem {
  key: string;
  label: string;
  done: boolean;
  href: string;
}

/** The checklist an investor-ready profile needs, and how far along it is. */
export function investorReadiness(input: {
  startup: { description?: string | null; logo_url?: string | null } | null;
  fundraising: StartupFundraising | null;
  documents: Pick<StartupDocument, 'category' | 'document_type'>[];
  teamSize: number;
}): { items: ReadinessItem[]; score: number } {
  const f = input.fundraising;
  const docs = input.documents ?? [];
  const metricsCount = keyMetrics(f).length;
  const items: ReadinessItem[] = [
    {
      key: 'description',
      label: 'Describe what you build (80+ characters)',
      done: (input.startup?.description?.trim().length ?? 0) >= 80,
      href: '/workspace/settings',
    },
    { key: 'one_liner', label: 'Write a one-line pitch', done: !!f?.one_liner?.trim(), href: '/workspace/fundraising' },
    {
      key: 'round',
      label: 'Add your round and ask',
      done: !!f && (!f.is_raising || (!!f.round_type && !!f.ask_amount)),
      href: '/workspace/fundraising',
    },
    { key: 'metrics', label: 'Share at least 3 key metrics', done: metricsCount >= 3, href: '/workspace/fundraising' },
    { key: 'traction', label: 'Summarise your traction', done: !!f?.traction_summary?.trim(), href: '/workspace/fundraising' },
    {
      key: 'team',
      label: 'Introduce the team',
      done: !!f?.team_highlights?.trim() || input.teamSize > 1,
      href: '/workspace/fundraising',
    },
    {
      key: 'use_of_funds',
      label: 'Explain the use of funds',
      done: !!f && (!f.is_raising || !!f.use_of_funds?.trim()),
      href: '/workspace/fundraising',
    },
    {
      key: 'deck',
      label: 'Upload your pitch deck',
      done: docs.some((d) => d.document_type === 'pitch_deck'),
      href: '/workspace/data-room',
    },
    {
      key: 'data_room',
      label: 'Add one more investor document',
      done: docs.filter((d) => d.category === 'investor_facing' && d.document_type !== 'pitch_deck').length > 0,
      href: '/workspace/data-room',
    },
  ];
  const done = items.filter((i) => i.done).length;
  return { items, score: Math.round((done / items.length) * 100) };
}

/** Storage key for a data room file: <auth uid>/<startup id>/<timestamp>-<safe name>. */
export function dataRoomPath(authUserId: string, startupId: string, safeName: string, now = Date.now()): string {
  return `${authUserId}/${startupId}/${now}-${safeName}`;
}
