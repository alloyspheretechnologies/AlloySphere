import 'server-only';
import { consumeAiAssist, getBillingProfile } from './server';

/**
 * Counts an AI assist against the free founder plan and says whether to
 * serve it. Talent and investors are never limited. Always true while
 * billing_settings.enforce_free_limits is off or for Founder Pro members.
 */
export async function aiAssistAllowed(): Promise<boolean> {
  try {
    const profile = await getBillingProfile();
    if (!profile || profile.role !== 'founder') return true;
    return await consumeAiAssist(profile.profileId);
  } catch (err) {
    console.error('[billing] aiAssistAllowed failed', err);
    return true;
  }
}
