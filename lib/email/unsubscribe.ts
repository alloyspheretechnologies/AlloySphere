import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { CATEGORY_LABELS, isEmailCategory, preferenceColumn, type EmailCategory } from './catalog';

/**
 * Token-based unsubscribe, used by email links and the RFC 8058 one-click
 * POST. The token is a random per-user secret (notification_preferences.unsubscribe_token),
 * so no sign-in is needed and nothing else about the account is exposed.
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type UnsubscribeScope = EmailCategory | 'all';

export function parseScope(scope: unknown): UnsubscribeScope {
  return scope === 'all' || isEmailCategory(scope) ? scope : 'all';
}

export function parseUnsubscribeParams(token: unknown, scope: unknown): { token: string; scope: UnsubscribeScope } | null {
  if (typeof token !== 'string' || !UUID.test(token)) return null;
  return { token: token.toLowerCase(), scope: parseScope(scope) };
}

export function scopeLabel(scope: UnsubscribeScope): string {
  return scope === 'all' ? 'all AlloySphere emails' : `${CATEGORY_LABELS[scope].label.toLowerCase()} emails`;
}

/** Returns true when a matching preferences row was updated. */
export async function applyUnsubscribe(admin: SupabaseClient, token: string, scope: UnsubscribeScope): Promise<boolean> {
  const column = scope === 'all' ? 'email_enabled' : preferenceColumn(scope);
  const { data, error } = await admin
    .from('notification_preferences')
    .update({ [column]: false })
    .eq('unsubscribe_token', token)
    .select('user_id');
  if (error) throw new Error(`unsubscribe failed: ${error.message}`);
  return (data?.length ?? 0) > 0;
}
