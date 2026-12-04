/**
 * @jest-environment node
 */
import { buildDedupeKey, planNotificationEmail, resolveCtaPath } from '@/lib/email/catalog';
import { renderEmail } from '@/lib/email/templates';
import { allowsCategory, DEFAULT_PREFERENCES } from '@/lib/email/recipients';
import { parseUnsubscribeParams } from '@/lib/email/unsubscribe';
import { composeNotificationEmail, composeProductUpdateEmail, emailLinks } from '@/lib/services/email.service';

const USER = '11111111-1111-1111-1111-111111111111';
const CONV = '44444444-4444-4444-4444-444444444444';
const at = (iso: string) => new Date(iso);

describe('planNotificationEmail', () => {
  it('collapses a burst of messages in one conversation into one email per 15 minutes', () => {
    const msg = (content: string) => ({ user_id: USER, type: 'message', title: 'New message from Ravi', body: content, data: { conversation_id: CONV } });
    const a = planNotificationEmail(msg('hi'), at('2026-12-04T10:00:00Z'));
    const b = planNotificationEmail(msg('are you there?'), at('2026-12-04T10:05:00Z'));
    const c = planNotificationEmail(msg('later'), at('2026-12-04T10:20:00Z'));
    expect(a.dedupeKey).toBe(b.dedupeKey);
    expect(a.dedupeKey).not.toBe(c.dedupeKey);
    expect(a.quote).toBe('hi');
    expect(a.ctaPath).toBe('/messages');
    expect(a.category).toBe('messages');
  });

  it('dedupes the two live triggers that both fire on a new application', () => {
    const now = at('2026-12-04T10:00:00Z');
    const one = planNotificationEmail({ user_id: USER, type: 'application_received', title: 'New Application for CTO', body: 'Asha applied for CTO', data: { application_id: 'app-1', link: '/applications' } }, now);
    const two = planNotificationEmail({ user_id: USER, type: 'application_received', title: 'New application received', body: 'Someone applied for: CTO', data: { application_id: 'app-1' } }, now);
    expect(one.dedupeKey).toBe(two.dedupeKey);
    // Founders review applicants in the workspace, not on the applicant's /applications page.
    expect(one.ctaPath).toBe('/workspace/recruitment');
  });

  it('falls back to content-based keys when no event id is present', () => {
    const n = { user_id: USER, type: 'workspace_update', title: 'Roadmap changed', body: 'x' };
    const key = buildDedupeKey(n, { category: 'workspace', subject: () => '', ctaLabel: '', defaultPath: '/', throttle: 'none' }, at('2026-12-04T10:00:00Z'));
    expect(key).toMatch(/^n:workspace_update:1111.*:c[0-9a-f]{24}:\d+$/);
  });

  it('maps unknown types to a safe generic email', () => {
    const p = planNotificationEmail({ user_id: USER, type: 'brand_new_type', title: 'Something happened', body: 'details' });
    expect(p.category).toBe('network');
    expect(p.ctaPath).toBe('/home');
  });
});

describe('resolveCtaPath', () => {
  it('keeps links to existing pages and replaces the rest', () => {
    expect(resolveCtaPath('/pitch-requests?id=1', '/home')).toBe('/pitch-requests?id=1');
    expect(resolveCtaPath('/messages/abc', '/home')).toBe('/messages/abc');
    expect(resolveCtaPath('/network', '/home')).toBe('/home');
    expect(resolveCtaPath('https://evil.example', '/home')).toBe('/home');
    expect(resolveCtaPath('//evil.example', '/home')).toBe('/home');
    expect(resolveCtaPath(undefined, '/jobs')).toBe('/jobs');
  });
});

describe('preferences', () => {
  it('honours the master switch and categories', () => {
    expect(allowsCategory(DEFAULT_PREFERENCES, 'messages')).toBe(true);
    expect(allowsCategory({ ...DEFAULT_PREFERENCES, email_messages: false }, 'messages')).toBe(false);
    expect(allowsCategory({ ...DEFAULT_PREFERENCES, email_enabled: false }, 'account')).toBe(false);
    expect(allowsCategory({ ...DEFAULT_PREFERENCES, email_product_updates: false }, 'account')).toBe(true);
  });
});

describe('rendering', () => {
  beforeEach(() => {
    process.env.NEXT_PUBLIC_SITE_URL = 'https://alloysphere.online';
  });

  it('escapes user content in HTML', () => {
    const { html, text } = renderEmail({
      preheader: '<script>',
      heading: '<img src=x onerror=alert(1)>',
      paragraphs: ['a & b'],
      reason: 'r',
      preferencesUrl: 'https://alloysphere.online/settings',
    });
    expect(html).not.toContain('<img src=x');
    expect(html).toContain('&lt;img src=x');
    expect(html).toContain('a &amp; b');
    expect(text).toContain('a & b');
  });

  it('adds one-click unsubscribe headers and links for the right category', () => {
    const plan = planNotificationEmail({ user_id: USER, type: 'startup_liked', title: 'Ravi liked Acme', body: 'b', data: { startup_id: 's1' } });
    const email = composeNotificationEmail({ email: 'a@example.test', name: 'Asha Rao', unsubscribeToken: '55555555-5555-5555-5555-555555555555' }, plan);
    expect(email.oneClickUrl).toBe('https://alloysphere.online/api/email/unsubscribe?token=55555555-5555-5555-5555-555555555555&c=network');
    expect(email.html).toContain('Hi Asha,');
    expect(email.html).toContain('https://alloysphere.online/startup');
    expect(email.text).toContain('Unsubscribe from these emails: https://alloysphere.online/unsubscribe?token=');
  });

  it('welcome emails can only be stopped with the master switch', () => {
    expect(emailLinks('t', 'account').unsubscribeUrl).toContain('c=all');
  });

  it('splits product update paragraphs', () => {
    const email = composeProductUpdateEmail(
      { email: 'a@example.test', name: null, unsubscribeToken: null },
      { subject: 'New: pitch requests', heading: "What's new", body: 'First.\n\nSecond.', ctaLabel: 'Try it', ctaPath: '/pitch-requests' },
    );
    expect(email.html).toContain('First.');
    expect(email.html).toContain('Second.');
    expect(email.oneClickUrl).toBeNull();
  });
});

describe('unsubscribe params', () => {
  it('accepts only uuid tokens and known scopes', () => {
    expect(parseUnsubscribeParams('55555555-5555-5555-5555-555555555555', 'messages')).toEqual({ token: '55555555-5555-5555-5555-555555555555', scope: 'messages' });
    expect(parseUnsubscribeParams('55555555-5555-5555-5555-555555555555', 'bogus')?.scope).toBe('all');
    expect(parseUnsubscribeParams("x' or 1=1", 'all')).toBeNull();
  });
});
