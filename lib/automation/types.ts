/**
 * AI automation: the drafts an AI can prepare, and the rules for each.
 *
 * Shared by the AI connector (which creates drafts), the approval
 * page (which edits them) and the approval API (which validates the edit).
 * Pure module: safe in the browser and in tests.
 */
import { z } from 'zod';
import { ROLE_TITLE_MAX, validateRoleTitle } from '@/lib/talent/role-validation';

export const UPDATE_TYPES = [
  { value: 'general_update', label: 'General update' },
  { value: 'milestone', label: 'Milestone' },
  { value: 'product_launch', label: 'Product launch' },
  { value: 'funding_update', label: 'Funding' },
  { value: 'team_update', label: 'Team' },
] as const;

export const COMMITMENTS = [
  { value: 'full_time', label: 'Full time' },
  { value: 'part_time', label: 'Part time' },
  { value: 'internship', label: 'Internship' },
  { value: 'contract', label: 'Contract' },
  { value: 'equity_only', label: 'Equity only' },
] as const;

export const DECISIONS = [
  { value: 'reviewing', label: 'Move to review' },
  { value: 'interview', label: 'Invite to interview' },
  { value: 'accepted', label: 'Accept and add to the team' },
  { value: 'rejected', label: 'Decline' },
] as const;

const values = <T extends readonly { value: string }[]>(list: T) =>
  list.map((o) => o.value) as [T[number]['value'], ...T[number]['value'][]];

// Any UUID-shaped id (zod's .uuid() rejects some valid Postgres ids).
export const uuidLike = z
  .string()
  .regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, 'must be an id');

/** Text the AI left for someone to fill in, like "[your name]". Markdown links are fine. */
export const hasPlaceholder = (text: string) => /\[[^\]\n]{2,60}\](?!\()/.test(text);

export const startupUpdateSchema = z.object({
  title: z.string().trim().min(4).max(140),
  content: z.string().trim().min(10).max(4000),
  update_type: z.enum(values(UPDATE_TYPES)).default('general_update'),
  share_to_feed: z.boolean().default(true),
});

const pay = z.number().int().min(0).max(100_000_000).nullable().optional();
/** Plain object schema, so the connector can publish it as a tool input. */
export const jobPostShape = z.object({
  title: z.string().trim().max(ROLE_TITLE_MAX),
  description: z.string().trim().min(30).max(6000),
  commitment: z.enum(values(COMMITMENTS)),
  required_skills: z.array(z.string().trim().min(1).max(40)).max(12).default([]),
  location: z.string().trim().max(80).default('Remote'),
  experience_level: z.string().trim().max(60).nullable().optional(),
  equity_range: z.string().trim().max(60).nullable().optional(),
  salary_min: pay,
  salary_max: pay,
  salary_period: z.enum(['month', 'year']).default('year'),
  unpaid: z.boolean().default(false),
});
export const jobPostSchema = jobPostShape.superRefine((v, ctx) => {
  const title = validateRoleTitle(v.title);
  if (!title.ok) ctx.addIssue({ code: 'custom', path: ['title'], message: title.error ?? 'Check the title.' });
  const min = v.salary_min ?? null;
  const max = v.salary_max ?? null;
  if (min !== null && max !== null && max < min) {
    ctx.addIssue({ code: 'custom', path: ['salary_max'], message: 'The maximum pay must be at least the minimum.' });
  }
  if (min === null && max === null && !v.unpaid && v.commitment !== 'equity_only') {
    ctx.addIssue({ code: 'custom', path: ['salary_min'], message: 'Add a pay range in rupees, or mark the role as unpaid.' });
  }
});

export const applicationDecisionSchema = z.object({
  application_id: uuidLike,
  status: z.enum(values(DECISIONS)),
  note: z.string().trim().max(1000).default(''),
  applicant_name: z.string().max(200).optional(),
  role_title: z.string().max(200).optional(),
});

export const investorPitchSchema = z.object({
  investor_id: uuidLike,
  message: z.string().trim().min(20).max(1000),
  share_data_room: z.boolean().default(false),
  investor_name: z.string().max(200).optional(),
  fit: z.array(z.string().max(200)).max(6).optional(),
});

export const jobApplicationSchema = z.object({
  opportunity_id: uuidLike,
  note: z.string().trim().min(20).max(2000),
  match_score: z.number().int().min(0).max(100),
  role_title: z.string().max(200).optional(),
  startup_name: z.string().max(200).optional(),
  matched_skills: z.array(z.string().max(60)).max(12).optional(),
});

export const ACTION_SCHEMAS = {
  startup_update: startupUpdateSchema,
  job_post: jobPostSchema,
  application_decision: applicationDecisionSchema,
  investor_pitch: investorPitchSchema,
  job_application: jobApplicationSchema,
} as const;

export type ActionKind = keyof typeof ACTION_SCHEMAS;
export type ActionPayload<K extends ActionKind = ActionKind> = z.infer<(typeof ACTION_SCHEMAS)[K]>;

export const ACTION_LABELS: Record<ActionKind, { label: string; icon: import('@/components/ui/icon').IconName; approve: string; done: string }> = {
  startup_update: { label: 'Startup update', icon: 'campaign', approve: 'Publish', done: 'Published' },
  job_post: { label: 'New role', icon: 'work', approve: 'Post role', done: 'Role posted' },
  application_decision: { label: 'Applicant decision', icon: 'how_to_reg', approve: 'Send decision', done: 'Decision sent' },
  investor_pitch: { label: 'Investor pitch', icon: 'handshake', approve: 'Send pitch', done: 'Pitch sent' },
  job_application: { label: 'Job application', icon: 'description', approve: 'Send application', done: 'Application sent' },
};

/**
 * Fields a person can't change while approving: they say who the draft is
 * about, so changing them would make it a different draft.
 */
export const LOCKED_FIELDS: Record<ActionKind, readonly string[]> = {
  startup_update: [],
  job_post: [],
  application_decision: ['application_id', 'applicant_name', 'role_title'],
  investor_pitch: ['investor_id', 'investor_name', 'fit'],
  job_application: ['opportunity_id', 'match_score', 'role_title', 'startup_name', 'matched_skills'],
};

export interface AiAction {
  id: string;
  kind: ActionKind;
  payload: Record<string, unknown>;
  summary: string;
  source: 'connector' | 'autopilot';
  client_name: string | null;
  status: 'pending' | 'approved' | 'rejected';
  result: Record<string, unknown> | null;
  created_at: string;
  expires_at: string;
  decided_at: string | null;
}

/** First problem in a failed parse, in words a person can act on. */
export function firstIssue(error: z.ZodError): string {
  const issue = error.issues[0];
  const field = issue?.path?.[0] ? String(issue.path[0]).replace(/_/g, ' ') : '';
  return field ? `${field.charAt(0).toUpperCase()}${field.slice(1)}: ${issue.message}` : issue?.message ?? 'Check the draft.';
}

export interface AiSettings {
  apply_mode: 'off' | 'draft' | 'auto';
  apply_min_score: number;
  apply_weekly_limit: number;
  apply_commitments: string[];
  apply_include_unpaid: boolean;
  apply_note: string | null;
}

export const DEFAULT_AI_SETTINGS: AiSettings = {
  apply_mode: 'off',
  apply_min_score: 75,
  apply_weekly_limit: 5,
  apply_commitments: [],
  apply_include_unpaid: false,
  apply_note: null,
};
