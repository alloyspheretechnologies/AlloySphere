/**
 * Email preference categories. Shared by server code and the settings UI, so
 * keep this file free of server-only imports.
 */

/** Preference switches, mirroring notification_preferences.email_* columns. */
export const EMAIL_CATEGORIES = [
  'messages',
  'applications',
  'pitch_requests',
  'network',
  'workspace',
  'product_updates',
] as const;
export type EmailCategory = (typeof EMAIL_CATEGORIES)[number];

/** 'account' emails (welcome) obey only the master switch. */
export type EmailCategoryOrAccount = EmailCategory | 'account';

export const CATEGORY_LABELS: Record<EmailCategory, { label: string; description: string }> = {
  messages: { label: 'Direct messages', description: 'When someone sends you a message.' },
  applications: {
    label: 'Applications',
    description: 'New applicants for your roles, and news about roles you applied for.',
  },
  pitch_requests: {
    label: 'Pitch requests',
    description: 'When an investor asks for your pitch, or a founder answers yours.',
  },
  network: {
    label: 'Network activity',
    description: 'Connection requests, investor interest, likes and follows on your startup, and comments on your posts.',
  },
  workspace: { label: 'Workspace', description: 'Tasks assigned to you and team changes.' },
  product_updates: {
    label: 'Product updates',
    description: 'Occasional news about new AlloySphere features. No more than a few a month.',
  },
};

export function preferenceColumn(category: EmailCategory) {
  return `email_${category}` as const;
}

export function isEmailCategory(value: unknown): value is EmailCategory {
  return typeof value === 'string' && (EMAIL_CATEGORIES as readonly string[]).includes(value);
}
