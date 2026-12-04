import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { EMAIL_CATEGORIES, preferenceColumn, type EmailCategory, type EmailCategoryOrAccount } from './catalog';

/**
 * Database side of email: who gets what, and the send log. All functions take
 * the service-role client (RLS keeps email_log and unsubscribe tokens away
 * from browsers).
 */

export type Preferences = { email_enabled: boolean; unsubscribe_token: string | null } & Record<
  `email_${EmailCategory}`,
  boolean
>;

const PREF_COLUMNS = ['email_enabled', 'unsubscribe_token', ...EMAIL_CATEGORIES.map(preferenceColumn)].join(', ');

export const DEFAULT_PREFERENCES: Preferences = {
  email_enabled: true,
  unsubscribe_token: null,
  ...(Object.fromEntries(EMAIL_CATEGORIES.map((c) => [preferenceColumn(c), true])) as Record<`email_${EmailCategory}`, boolean>),
};

export function allowsCategory(prefs: Preferences, category: EmailCategoryOrAccount): boolean {
  if (!prefs.email_enabled) return false;
  if (category === 'account') return true;
  return prefs[preferenceColumn(category)] !== false;
}

export async function loadPreferences(admin: SupabaseClient, profileId: string): Promise<Preferences> {
  const { data } = await admin
    .from('notification_preferences')
    .select(PREF_COLUMNS)
    .eq('user_id', profileId)
    .maybeSingle();
  if (data) return data as unknown as Preferences;

  // Profiles created before the migration, or if the insert trigger is missing.
  const { data: created } = await admin
    .from('notification_preferences')
    .upsert({ user_id: profileId }, { onConflict: 'user_id' })
    .select(PREF_COLUMNS)
    .maybeSingle();
  return (created as unknown as Preferences) ?? DEFAULT_PREFERENCES;
}

export interface ResolvedRecipient {
  profileId: string;
  name: string | null;
  email: string;
  prefs: Preferences;
}

/**
 * notifications.user_id is a profiles.id. Resolve it to the verified sign-in
 * email. Returns null when there is no usable address.
 */
export async function resolveRecipient(admin: SupabaseClient, profileId: string): Promise<ResolvedRecipient | null> {
  const { data: profile } = await admin
    .from('profiles')
    .select('id, user_id, name')
    .eq('id', profileId)
    .maybeSingle();
  const authUserId = (profile?.user_id as string | undefined) ?? profileId;

  const { data: userData } = await admin.auth.admin.getUserById(authUserId);
  const user = userData?.user;
  if (!user?.email) return null;
  // Do not email unconfirmed addresses: protects sender reputation and stops
  // someone signing up with another person's address to spam them.
  if (!user.email_confirmed_at && !user.confirmed_at) return null;

  const prefs = await loadPreferences(admin, profile?.id ?? profileId);
  return { profileId: profile?.id ?? profileId, name: (profile?.name as string | null) ?? null, email: user.email, prefs };
}

/**
 * Reserve a dedupe key before sending. Returns false when another request
 * already claimed it (duplicate trigger, webhook retry, throttle window).
 */
export async function claimEmail(
  admin: SupabaseClient,
  entry: { dedupeKey: string; userId: string; notificationId?: string | null; kind: string },
): Promise<boolean> {
  const { error } = await admin.from('email_log').insert({
    dedupe_key: entry.dedupeKey,
    user_id: entry.userId,
    notification_id: entry.notificationId ?? null,
    kind: entry.kind,
    status: 'pending',
  });
  if (!error) return true;
  if (error.code === '23505') return false;
  throw new Error(`email_log insert failed: ${error.message}`);
}

/**
 * Record the outcome. A failed or skipped send releases its dedupe key (by
 * renaming it) so a retry can go through.
 */
export async function finishEmail(
  admin: SupabaseClient,
  dedupeKey: string,
  outcome: { status: 'sent' | 'failed' | 'skipped'; providerId?: string | null; error?: string | null },
) {
  const update: Record<string, unknown> = {
    status: outcome.status,
    provider_message_id: outcome.providerId ?? null,
    error: outcome.error ? outcome.error.slice(0, 500) : null,
  };
  if (outcome.status !== 'sent') update.dedupe_key = `${dedupeKey}#${outcome.status}:${Date.now()}`;
  await admin.from('email_log').update(update).eq('dedupe_key', dedupeKey);
}
