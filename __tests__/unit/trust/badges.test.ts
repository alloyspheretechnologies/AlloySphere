import { mergeBadgeRows } from '@/lib/trust/badges';
import { isAdmin, isAdminEmail } from '@/lib/admin/access';
import { shareTargets } from '@/lib/share';
import { compensationSummary } from '@/lib/talent/compensation';

describe('mergeBadgeRows', () => {
  it('combines badges and reply speed, hiding reply speed under 3 decisions', () => {
    const out = mergeBadgeRows(
      [{ startup_id: 'a', verified: true, dpiit: false, cohort_name: 'Cohort 1' }],
      [
        { startup_id: 'a', decided: 4, median_days: '2.5' },
        { startup_id: 'b', decided: 2, median_days: 1 },
      ]
    );
    expect(out.a).toEqual({ verified: true, dpiit: false, cohortName: 'Cohort 1', replyDays: 2.5 });
    expect(out.b.replyDays).toBeNull();
  });
});

describe('admin access', () => {
  const old = process.env.ADMIN_EMAILS;
  afterEach(() => {
    process.env.ADMIN_EMAILS = old;
  });
  it('accepts the admin role or a listed email, case-insensitively', () => {
    process.env.ADMIN_EMAILS = 'Owner@Example.com, ops@example.com';
    expect(isAdminEmail('owner@example.com')).toBe(true);
    expect(isAdmin('talent', 'OPS@example.com')).toBe(true);
    expect(isAdmin('admin', null)).toBe(true);
    expect(isAdmin('founder', 'someone@example.com')).toBe(false);
  });
  it('denies everyone by email when the list is empty', () => {
    process.env.ADMIN_EMAILS = '';
    expect(isAdminEmail('owner@example.com')).toBe(false);
  });
});

describe('shareTargets', () => {
  it('encodes the url and text for each app', () => {
    const t = shareTargets('https://alloysphere.online/startup/a b', 'Hi & bye');
    expect(t.linkedin).toContain(encodeURIComponent('https://alloysphere.online/startup/a b'));
    expect(t.whatsapp).toContain(encodeURIComponent('Hi & bye'));
    expect(t.email.startsWith('mailto:?subject=')).toBe(true);
  });
});

describe('compensationSummary with unpaid roles', () => {
  it('labels unpaid roles honestly', () => {
    expect(compensationSummary({ pay_unpaid: true }).label).toBe('Unpaid');
    expect(compensationSummary({ pay_unpaid: true, equity_range: '1%' }).label).toBe('Unpaid + 1% equity');
    expect(compensationSummary({}).label).toBe('Pay not listed');
  });
});
