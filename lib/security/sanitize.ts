/**
 * Small, dependency-free sanitizers used on the server.
 */

/** Roles a user may pick for themselves. 'admin' is granted only in the database by an operator. */
export const SELF_SERVICE_ROLES = ['founder', 'talent', 'investor'] as const;
export type SelfServiceRole = (typeof SELF_SERVICE_ROLES)[number];

export function parseSelfServiceRole(value: unknown): SelfServiceRole | null {
  return typeof value === 'string' && (SELF_SERVICE_ROLES as readonly string[]).includes(value)
    ? (value as SelfServiceRole)
    : null;
}

/** Escape text for safe interpolation into HTML (emails, server-rendered strings). */
export function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Accept only an in-app relative path such as "/pitch-requests?id=1".
 * Rejects absolute URLs, protocol-relative URLs ("//evil.com"), backslash
 * tricks and control characters, which prevents open redirects and phishing
 * links in emails.
 */
export function safeRelativePath(value: unknown, fallback: string | null = null): string | null {
  if (typeof value !== 'string') return fallback;
  const v = value.trim();
  if (!v.startsWith('/') || v.startsWith('//') || v.startsWith('/\\')) return fallback;
  if (/[\u0000-\u001f\u007f\\]/.test(v)) return fallback;
  if (v.length > 512) return fallback;
  try {
    const parsed = new URL(v, 'https://placeholder.invalid');
    if (parsed.host !== 'placeholder.invalid') return fallback;
    return parsed.pathname + parsed.search + parsed.hash;
  } catch {
    return fallback;
  }
}

/** Collapse whitespace and cap length for single-line text such as email subjects. */
export function singleLine(value: unknown, max = 200): string {
  return String(value ?? '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim()
    .slice(0, max);
}
