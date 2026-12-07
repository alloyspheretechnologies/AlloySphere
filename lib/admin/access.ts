/**
 * Who may use the admin pages: profiles with role 'admin', plus the email
 * addresses listed in ADMIN_EMAILS (comma-separated, server-only). The
 * allowlist lets the founder review cohorts and verifications from their
 * normal account without changing its role.
 */
export function adminEmails(): string[] {
  return (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter((e) => e.includes('@'));
}

export function isAdminEmail(email: unknown): boolean {
  if (typeof email !== 'string' || !email) return false;
  return adminEmails().includes(email.trim().toLowerCase());
}

export function isAdmin(role: unknown, email: unknown): boolean {
  return role === 'admin' || isAdminEmail(email);
}
