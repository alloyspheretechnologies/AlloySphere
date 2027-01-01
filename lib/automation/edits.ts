/**
 * Changes an AI can suggest to what is already on AlloySphere: the person's
 * profile, their startup page, posted updates and posted roles.
 *
 * A draft holds `changes` (field: new value) and `before` (field: value when
 * the draft was made). The person sees both side by side. approve_ai_action()
 * refuses the draft if the old value is no longer what is there.
 *
 * Left out on purpose, so only the person can change them: username, photo,
 * logo, who can see a page, the founder names, fundraising details, documents,
 * team roles and account settings.
 *
 * Pure module: safe in the browser and in tests.
 */
import { z } from 'zod';
import { INVESTOR_INDUSTRIES, INVESTOR_STAGES, INVESTOR_TICKET_SIZES } from '@/lib/investor-options';
import { cleanLink, LINK_HELP } from '@/lib/links';
import { stageName } from '@/lib/stage';
import { ROLE_TITLE_MAX, validateRoleTitle } from '@/lib/talent/role-validation';
import { COMMITMENTS, ROLE_STATUSES, UPDATE_TYPES, uuidLike, values } from './options';

const blankIsNull = (v: string | null) => v || null;
const line = (max: number) => z.string().trim().max(max).nullable().transform(blankIsNull);
const needed = (min: number, max: number) => z.string().trim().min(min).max(max);
const link = z
  .string()
  .max(500)
  .nullable()
  .refine((v) => cleanLink(v) !== undefined, LINK_HELP)
  .transform((v) => cleanLink(v) ?? null);
const words = (count: number, length: number) =>
  z.array(z.string().trim().min(1).max(length)).max(count).transform((list) => [...new Set(list)]);
const rupees = z.number().int().min(0).max(100_000_000).nullable();
const dollars = z.number().min(0).max(1_000_000_000).nullable();

const STAGES = ['idea', 'mvp', 'seed', 'series_a', 'series_b', 'growth'] as const;

const profileChanges = z
  .object({
    name: needed(2, 80),
    headline: line(160),
    bio: line(4000),
    location: line(120),
    skills: words(40, 40),
    linkedin_url: link,
    github_url: link,
    portfolio_url: link,
    firm_name: line(120),
    investment_thesis: line(2000),
    website: link,
    preferred_stages: z.array(z.enum(STAGES)).max(6),
    preferred_industries: z.array(z.enum(INVESTOR_INDUSTRIES as [string, ...string[]])).max(14),
    check_size_min: dollars,
    check_size_max: dollars,
  })
  .partial()
  .strict();

const startupChanges = z
  .object({
    name: needed(2, 80),
    description: needed(20, 6000),
    industry: needed(2, 60),
    stage: z.enum(STAGES),
    website: link,
  })
  .partial()
  .strict();

const updateChanges = z
  .object({
    title: needed(4, 140),
    content: needed(10, 4000),
    update_type: z.enum(values(UPDATE_TYPES)),
  })
  .partial()
  .strict();

const roleChanges = z
  .object({
    title: z.string().trim().superRefine((t, ctx) => {
      const check = validateRoleTitle(t);
      if (!check.ok) ctx.addIssue({ code: 'custom', message: check.error ?? 'Check the title.' });
    }),
    description: needed(30, 6000),
    commitment: z.enum(values(COMMITMENTS)),
    required_skills: words(12, 40),
    location: line(80),
    experience_level: line(60),
    equity_range: line(60),
    salary_min: rupees,
    salary_max: rupees,
    salary_period: z.enum(['month', 'year']),
    pay_unpaid: z.boolean(),
    status: z.enum(values(ROLE_STATUSES)),
  })
  .partial()
  .strict()
  .refine((v) => v.salary_min == null || v.salary_max == null || v.salary_max >= v.salary_min, {
    path: ['salary_max'],
    message: 'The maximum pay must be at least the minimum.',
  });

const before = z.record(z.string(), z.unknown());

/** At least one change, and an old value to compare each one with. */
const withBefore = <T extends { changes: object; before: Record<string, unknown> }>(v: T, ctx: z.RefinementCtx) => {
  const keys = Object.keys(v.changes);
  if (!keys.length) ctx.addIssue({ code: 'custom', message: 'Nothing is left to change. Discard the draft instead.' });
  if (keys.some((k) => !(k in v.before))) ctx.addIssue({ code: 'custom', message: 'This draft changed more than it showed. Ask your AI for a fresh one.' });
};

export const EDIT_SCHEMAS = {
  profile_edit: z.object({ changes: profileChanges, before }).superRefine(withBefore),
  startup_edit: z.object({ changes: startupChanges, before }).superRefine(withBefore),
  update_edit: z.object({ update_id: uuidLike, changes: updateChanges, before }).superRefine(withBefore),
  role_edit: z.object({ role_id: uuidLike, role_title: z.string().max(200), changes: roleChanges, before }).superRefine(withBefore),
  update_delete: z.object({ update_id: uuidLike, before, also_remove_post: z.boolean().default(true) }),
  role_delete: z.object({ role_id: uuidLike, before, applications: z.number().int().min(0) }),
} as const;

export const CHANGE_SCHEMAS = {
  profile_edit: profileChanges,
  startup_edit: startupChanges,
  update_edit: updateChanges,
  role_edit: roleChanges,
} as const;

export type EditKind = keyof typeof CHANGE_SCHEMAS;
export type RemoveKind = 'update_delete' | 'role_delete';
export const isEdit = (kind: string): kind is EditKind => kind in CHANGE_SCHEMAS;

type Option = { value: string; label: string };
export type EditField =
  | { key: string; label: string; type: 'text' | 'area'; max: number }
  | { key: string; label: string; type: 'number' | 'yesno' }
  | { key: string; label: string; type: 'select'; options: readonly Option[] }
  /** A list typed with commas, or picked from fixed options. */
  | { key: string; label: string; type: 'list'; options?: readonly Option[] };

const STAGE_OPTIONS: Option[] = STAGES.map((s) => ({ value: s, label: stageName(s) }));

/** What the approval page calls each field, and how the person edits it. In the order they are shown. */
export const EDIT_FIELDS: Record<EditKind, readonly EditField[]> = {
  profile_edit: [
    { key: 'name', label: 'Name', type: 'text', max: 80 },
    { key: 'headline', label: 'Headline', type: 'text', max: 160 },
    { key: 'bio', label: 'About', type: 'area', max: 4000 },
    { key: 'location', label: 'Location', type: 'text', max: 120 },
    { key: 'skills', label: 'Skills', type: 'list' },
    { key: 'linkedin_url', label: 'LinkedIn', type: 'text', max: 500 },
    { key: 'github_url', label: 'GitHub', type: 'text', max: 500 },
    { key: 'portfolio_url', label: 'Portfolio', type: 'text', max: 500 },
    { key: 'firm_name', label: 'Firm', type: 'text', max: 120 },
    { key: 'investment_thesis', label: 'Investment thesis', type: 'area', max: 2000 },
    { key: 'website', label: 'Website', type: 'text', max: 500 },
    { key: 'check_size_min', label: 'Smallest ticket (US$)', type: 'number' },
    { key: 'check_size_max', label: 'Largest ticket (US$)', type: 'number' },
    { key: 'preferred_stages', label: 'Stages', type: 'list', options: INVESTOR_STAGES },
    { key: 'preferred_industries', label: 'Industries', type: 'list', options: INVESTOR_INDUSTRIES.map((i) => ({ value: i, label: i })) },
  ],
  startup_edit: [
    { key: 'name', label: 'Startup name', type: 'text', max: 80 },
    { key: 'description', label: 'Description', type: 'area', max: 6000 },
    { key: 'industry', label: 'Industry', type: 'text', max: 60 },
    { key: 'stage', label: 'Stage', type: 'select', options: STAGE_OPTIONS },
    { key: 'website', label: 'Website', type: 'text', max: 500 },
  ],
  update_edit: [
    { key: 'title', label: 'Title', type: 'text', max: 140 },
    { key: 'content', label: 'Update', type: 'area', max: 4000 },
    { key: 'update_type', label: 'Type', type: 'select', options: UPDATE_TYPES },
  ],
  role_edit: [
    { key: 'status', label: 'Status', type: 'select', options: ROLE_STATUSES },
    { key: 'title', label: 'Role title', type: 'text', max: ROLE_TITLE_MAX },
    { key: 'description', label: 'Description', type: 'area', max: 6000 },
    { key: 'commitment', label: 'Type', type: 'select', options: COMMITMENTS },
    { key: 'required_skills', label: 'Skills', type: 'list' },
    { key: 'location', label: 'Location', type: 'text', max: 80 },
    { key: 'experience_level', label: 'Experience', type: 'text', max: 60 },
    { key: 'salary_min', label: 'Pay from (₹)', type: 'number' },
    { key: 'salary_max', label: 'Pay to (₹)', type: 'number' },
    { key: 'salary_period', label: 'Pay is per', type: 'select', options: [{ value: 'month', label: 'Month' }, { value: 'year', label: 'Year' }] },
    { key: 'pay_unpaid', label: 'Unpaid role', type: 'yesno' },
    { key: 'equity_range', label: 'Equity', type: 'text', max: 60 },
  ],
};

/** An old or new value as the person reads it. Empty values come back as ''. */
export function showValue(field: EditField, value: unknown): string {
  if (field.type === 'yesno') return value ? 'Yes' : 'No';
  if (value === null || value === undefined || value === '') return '';
  if (field.type === 'number') return Number(value).toLocaleString('en-IN');
  const name = (v: unknown) => ('options' in field && field.options?.find((o) => o.value === v)?.label) || String(v);
  return Array.isArray(value) ? value.map(name).join(', ') : name(value);
}

const empty = (v: unknown) => v === null || v === undefined || v === '' || (Array.isArray(v) && !v.length);
const same = (a: unknown, b: unknown) => (empty(a) && empty(b)) || JSON.stringify(a) === JSON.stringify(b);

/** Keeps the fields that would really change, with their old values. */
export function onlyChanges(current: Record<string, unknown>, wanted: Record<string, unknown>) {
  const changes: Record<string, unknown> = {};
  const old: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(wanted)) {
    if (value === undefined || same(current[key], value)) continue;
    changes[key] = value;
    old[key] = current[key] ?? null;
  }
  return { changes, before: old };
}

export const TICKET_LABELS = INVESTOR_TICKET_SIZES.map((t) => t.label) as [string, ...string[]];
