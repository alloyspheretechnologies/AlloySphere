import * as Sentry from '@sentry/nextjs';

/**
 * Security event log. Writes one structured line to the server logs (Vercel
 * log search: "[security]") and sends a warning to Sentry, where an alert
 * rule can notify on spikes (see docs/security/RUNBOOK.md).
 *
 * Never pass passwords, tokens, signatures, cookies or full request bodies
 * in `details`: ids, event names, counts and short reasons only.
 */
export type SecurityEvent =
  | 'webhook_bad_signature'
  | 'webhook_duplicate'
  | 'payment_mismatch'
  | 'admin_denied'
  | 'cron_bad_secret';

const MAX_VALUE = 200;

function clean(details: Record<string, unknown>): Record<string, string | number | boolean | null> {
  const out: Record<string, string | number | boolean | null> = {};
  for (const [key, value] of Object.entries(details)) {
    if (value === null || value === undefined) out[key] = null;
    else if (typeof value === 'number' || typeof value === 'boolean') out[key] = value;
    else out[key] = String(value).slice(0, MAX_VALUE);
  }
  return out;
}

export function logSecurityEvent(event: SecurityEvent, details: Record<string, unknown> = {}): void {
  const safe = clean(details);
  console.warn(`[security] ${JSON.stringify({ event, ...safe })}`);
  try {
    Sentry.captureMessage(`security:${event}`, { level: 'warning', tags: { security_event: event }, extra: safe });
  } catch {
    // Logging must never break the request.
  }
}
