/**
 * What each in-app notification looks like as an email, which preference
 * switch controls it, and how duplicates are collapsed.
 *
 * Pure module (no I/O) so it is easy to test.
 */
import { createHash } from 'node:crypto';
import { safeRelativePath, singleLine } from '@/lib/security/sanitize';

import {
  CATEGORY_LABELS,
  EMAIL_CATEGORIES,
  isEmailCategory,
  preferenceColumn,
  type EmailCategory,
  type EmailCategoryOrAccount,
} from './categories';

export { CATEGORY_LABELS, EMAIL_CATEGORIES, isEmailCategory, preferenceColumn };
export type { EmailCategory, EmailCategoryOrAccount };

export interface NotificationRecord {
  id?: string | null;
  user_id: string;
  type: string;
  title: string;
  body?: string | null;
  data?: Record<string, unknown> | null;
  link?: string | null;
}

export interface EmailPlan {
  category: EmailCategoryOrAccount;
  subject: string;
  /** Hidden preview line shown by inbox apps next to the subject. */
  preheader: string;
  heading: string;
  /** Plain text paragraphs; escaped when rendered. */
  paragraphs: string[];
  /** Optional quoted text, e.g. a message preview. */
  quote?: string;
  ctaLabel: string;
  /** In-app relative path for the button. */
  ctaPath: string;
  /** Unique key in email_log; a second send with the same key is skipped. */
  dedupeKey: string;
}

type Throttle = 'none' | '15m' | '1h' | '1d';

interface TypeRule {
  category: EmailCategoryOrAccount;
  subject: (n: NotificationRecord) => string;
  ctaLabel: string;
  defaultPath: string;
  /** Ignore the notification's own link (it points at the wrong side of the flow). */
  forceDefaultPath?: boolean;
  /** data field that identifies the underlying event, for de-duplication. */
  eventKey?: string[];
  /** Collapse further emails for the same key within this window. */
  throttle: Throttle;
  extra?: string;
}

const t = (n: NotificationRecord) => singleLine(n.title, 140);

/**
 * First path segments that exist as pages today. A notification link outside
 * this list (for example /network, which has no page) falls back to the
 * type's default so emails never lead to a 404. Add a segment here
 * when its page ships.
 */
export const KNOWN_ROUTE_SEGMENTS = [
  'home', 'dashboard', 'messages', 'discover', 'feed', 'jobs', 'opportunities', 'applications',
  'investments', 'pitch-requests', 'startup', 'investor', 'talent', 'profile',
  'workspace', 'settings', 'insights', 'about', 'contact', 'shortlist', 'cohort', 'automation',
] as const;

export function resolveCtaPath(raw: unknown, fallback: string): string {
  const path = safeRelativePath(raw);
  if (!path) return fallback;
  const segment = path.split(/[/?#]/)[1] ?? '';
  return (KNOWN_ROUTE_SEGMENTS as readonly string[]).includes(segment) ? path : fallback;
}

const RULES: Record<string, TypeRule> = {
  welcome: {
    category: 'account',
    subject: () => 'Welcome to AlloySphere',
    ctaLabel: 'Open your dashboard',
    defaultPath: '/home',
    throttle: 'none',
    eventKey: [],
  },
  message: {
    category: 'messages',
    subject: (n) => singleLine(n.title, 140) || 'You have a new message',
    ctaLabel: 'Reply on AlloySphere',
    defaultPath: '/messages',
    eventKey: ['conversation_id'],
    // One email per conversation per 15 minutes, so a burst of chat is one email.
    throttle: '15m',
    extra: 'Replies stay on AlloySphere, so your email address is never shared.',
  },
  application_received: {
    category: 'applications',
    subject: t,
    ctaLabel: 'Review application',
    defaultPath: '/workspace/recruitment',
    // Triggers link to /applications, which is the applicant's own list.
    forceDefaultPath: true,
    eventKey: ['application_id'],
    throttle: 'none',
    extra: 'Candidates hear back faster on AlloySphere when founders reply within 48 hours.',
  },
  application_accepted: {
    category: 'applications',
    subject: () => 'Good news about your application',
    ctaLabel: 'View your application',
    defaultPath: '/applications',
    eventKey: ['application_id'],
    throttle: 'none',
  },
  application_rejected: {
    category: 'applications',
    subject: () => 'An update on your application',
    ctaLabel: 'Explore more roles',
    defaultPath: '/jobs',
    eventKey: ['application_id'],
    throttle: 'none',
  },
  // Interview invites, "being reviewed", withdrawals and removed roles.
  application_updated: {
    category: 'applications',
    subject: t,
    ctaLabel: 'View the application',
    defaultPath: '/applications',
    eventKey: ['application_id', 'status'],
    throttle: 'none',
  },
  pitch_request_received: {
    category: 'pitch_requests',
    subject: t,
    ctaLabel: 'Respond to the request',
    defaultPath: '/pitch-requests',
    eventKey: ['pitch_request_id'],
    throttle: 'none',
  },
  pitch_request_responded: {
    category: 'pitch_requests',
    subject: t,
    ctaLabel: 'View pitch request',
    defaultPath: '/pitch-requests',
    eventKey: ['pitch_request_id', 'status'],
    throttle: 'none',
  },
  data_room_request: {
    category: 'pitch_requests',
    subject: t,
    ctaLabel: 'Review the request',
    defaultPath: '/workspace/data-room',
    eventKey: ['data_room_request_id'],
    throttle: 'none',
  },
  data_room_access_granted: {
    category: 'pitch_requests',
    subject: t,
    ctaLabel: 'Open the data room',
    defaultPath: '/discover',
    eventKey: ['access_id', 'startup_id'],
    throttle: '1h',
  },
  applicant_waiting: {
    category: 'applications',
    subject: t,
    ctaLabel: 'Reply to applicants',
    defaultPath: '/workspace/recruitment',
    forceDefaultPath: true,
    eventKey: ['startup_id'],
    // The job already waits 5 days between reminders; this is a backstop.
    throttle: '1d',
  },
  investor_digest: {
    category: 'network',
    subject: t,
    ctaLabel: 'See this week\'s startups',
    defaultPath: '/discover?thesis=1',
    eventKey: ['week'],
    throttle: 'none',
    extra: 'You get this weekly because you invest on AlloySphere. Change your sectors and stages in your investor profile, or turn off network emails in Settings.',
  },
  cohort_update: {
    category: 'account',
    subject: t,
    ctaLabel: 'Open the cohort page',
    defaultPath: '/cohort',
    eventKey: ['cohort_application_id', 'status'],
    throttle: 'none',
  },
  verification_update: {
    category: 'account',
    subject: t,
    ctaLabel: 'View your startup settings',
    defaultPath: '/workspace/settings',
    eventKey: ['startup_id', 'status'],
    throttle: 'none',
  },
  auto_applied: {
    category: 'applications',
    subject: t,
    ctaLabel: 'See what was sent',
    defaultPath: '/applications',
    eventKey: ['application_id'],
    throttle: 'none',
    extra: 'You turned on auto-apply. Change the rules or switch it off any time under Connect your AI.',
  },
  ai_drafts_ready: {
    category: 'applications',
    subject: t,
    ctaLabel: 'Check the drafts',
    defaultPath: '/automation',
    throttle: '1d',
  },
  connection_request: {
    category: 'network',
    subject: () => 'You have a new connection request',
    ctaLabel: 'View request',
    defaultPath: '/home',
    eventKey: ['request_id', 'requester_id'],
    throttle: 'none',
  },
  investor_interest: {
    category: 'network',
    subject: t,
    ctaLabel: 'See who it was',
    defaultPath: '/startup',
    eventKey: ['startup_id', 'investor_id'],
    throttle: 'none',
  },
  startup_liked: {
    category: 'network',
    subject: t,
    ctaLabel: 'View your startup',
    defaultPath: '/startup',
    eventKey: ['startup_id'],
    // Likes and follows are chatty: at most one email per startup per day.
    throttle: '1d',
  },
  startup_followed: {
    category: 'network',
    subject: t,
    ctaLabel: 'View your startup',
    defaultPath: '/startup',
    eventKey: ['startup_id'],
    throttle: '1d',
  },
  mention: { category: 'network', subject: t, ctaLabel: 'View', defaultPath: '/feed', throttle: '15m' },
  comment: { category: 'network', subject: t, ctaLabel: 'Read the comment', defaultPath: '/feed', eventKey: ['post_id'], throttle: '1h' },
  task_assigned: {
    category: 'workspace',
    subject: (n) => `New task: ${singleLine(n.body || n.title, 120)}`,
    ctaLabel: 'Open task',
    defaultPath: '/workspace/tasks',
    eventKey: ['task_id'],
    throttle: 'none',
  },
  task_updated: {
    category: 'workspace',
    subject: t,
    ctaLabel: 'Open workspace',
    defaultPath: '/workspace/tasks',
    eventKey: ['task_id', 'application_id', 'status'],
    throttle: '15m',
  },
  workspace_update: { category: 'workspace', subject: t, ctaLabel: 'Open workspace', defaultPath: '/workspace', throttle: '1h' },
  member_invited: { category: 'workspace', subject: t, ctaLabel: 'Open workspace', defaultPath: '/workspace', throttle: 'none' },
  member_joined: { category: 'workspace', subject: t, ctaLabel: 'Meet your team', defaultPath: '/workspace/team', throttle: 'none' },
};

const FALLBACK_RULE: TypeRule = {
  category: 'network',
  subject: t,
  ctaLabel: 'Open AlloySphere',
  defaultPath: '/home',
  throttle: '1h',
};

const WINDOW_SECONDS: Record<Throttle, number> = { none: 0, '15m': 900, '1h': 3600, '1d': 86400 };

function str(value: unknown): string | null {
  if (typeof value === 'string' && value.trim()) return value.trim().slice(0, 100);
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return null;
}

function shortHash(...parts: string[]) {
  return createHash('sha256').update(parts.join('\u0000')).digest('hex').slice(0, 24);
}

export function buildDedupeKey(n: NotificationRecord, rule: TypeRule, now: Date): string {
  const data = n.data ?? {};
  const ids = (rule.eventKey ?? []).map((k) => str(data[k])).filter((v): v is string => !!v);
  // Without an event id, fall back to the content: duplicate triggers produce
  // identical text for the same event.
  const identity = ids.length > 0 ? ids.join(':') : `c${shortHash(n.title, n.body ?? '')}`;
  const window = WINDOW_SECONDS[rule.throttle];
  const bucket = window > 0 ? `:${Math.floor(now.getTime() / 1000 / window)}` : '';
  // Content-based keys always get at least an hourly bucket so the same text
  // can be emailed again later (e.g. a second identical task title next week).
  const fallbackBucket = ids.length === 0 && window === 0 ? `:${Math.floor(now.getTime() / 3_600_000)}` : '';
  return `n:${n.type}:${n.user_id}:${identity}${bucket}${fallbackBucket}`.slice(0, 300);
}

/** Turn a notification row into the email to send. */
export function planNotificationEmail(n: NotificationRecord, now = new Date()): EmailPlan {
  const rule = RULES[n.type] ?? FALLBACK_RULE;
  const title = singleLine(n.title, 200);
  const body = String(n.body ?? '').trim().slice(0, 1500);
  const rawLink = n.data?.link ?? n.link;
  const ctaPath = rule.forceDefaultPath ? rule.defaultPath : resolveCtaPath(rawLink, rule.defaultPath);

  const paragraphs: string[] = [];
  let quote: string | undefined;
  if (n.type === 'message') {
    quote = body.slice(0, 500) || undefined;
  } else if (body) {
    paragraphs.push(body);
  }
  if (rule.extra) paragraphs.push(rule.extra);

  const heading = n.type === 'welcome' ? 'Welcome to AlloySphere' : title || 'You have a new notification';
  const preheader = singleLine(quote ?? body ?? title, 140) || title;

  return {
    category: rule.category,
    subject: singleLine(rule.subject(n), 150) || 'New activity on AlloySphere',
    preheader,
    heading,
    paragraphs,
    quote,
    ctaLabel: rule.ctaLabel,
    ctaPath,
    dedupeKey: buildDedupeKey(n, rule, now),
  };
}

export function notificationCategory(type: string): EmailCategoryOrAccount {
  return (RULES[type] ?? FALLBACK_RULE).category;
}
