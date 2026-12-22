import {
  approxInr,
  dataRoomPath,
  formatMoney,
  investorReadiness,
  keyMetrics,
  matchesAskBucket,
  matchesTraction,
  type StartupFundraising,
} from '@/lib/fundraising';
import { planNotificationEmail } from '@/lib/email/catalog';
import { getNavGroups, navHrefs } from '@/lib/navigation';

const base: StartupFundraising = {
  startup_id: 's1',
  is_raising: true,
  round_type: 'seed',
  instrument: 'safe',
  currency: 'INR',
  ask_amount: 2_00_00_000,
  committed_amount: null,
  min_ticket: null,
  one_liner: 'Hiring for college founders',
  traction_summary: null,
  use_of_funds: null,
  team_highlights: null,
  monthly_revenue: 150000,
  active_users: 1200,
  paying_customers: null,
  growth_rate_pct: 12.5,
  runway_months: null,
  extra_metrics: [{ label: 'LOIs', value: '3 signed' }, { label: ' ', value: 'ignored' }],
  founded_year: 2025,
  location: 'Hyderabad',
  visibility: 'investors',
};

describe('formatMoney', () => {
  it.each([
    [2_00_00_000, 'INR', '₹2 Cr'],
    [2_50_00_000, 'INR', '₹2.5 Cr'],
    [40_00_000, 'INR', '₹40 L'],
    [75000, 'INR', '₹75,000'],
    [1_200_000, 'USD', '$1.2M'],
    [250_000, 'USD', '$250k'],
    [900, 'USD', '$900'],
  ] as const)('%s %s -> %s', (amount, currency, out) => {
    expect(formatMoney(amount, currency)).toBe(out);
  });

  it('returns an empty string for missing values', () => {
    expect(formatMoney(null)).toBe('');
  });
});

describe('filters', () => {
  it('buckets INR and USD asks together using an approximate rate', () => {
    expect(approxInr(100_000, 'USD')).toBe(8_500_000);
    expect(matchesAskBucket(base, '50l-2cr')).toBe(false); // exactly 2 Cr falls in the next bucket
    expect(matchesAskBucket(base, '2cr-10cr')).toBe(true);
    expect(matchesAskBucket({ ask_amount: 100_000, currency: 'USD' }, '50l-2cr')).toBe(true);
    expect(matchesAskBucket(null, 'lt50l')).toBe(false);
    expect(matchesAskBucket(null, 'any')).toBe(true);
  });

  it('matches traction levels', () => {
    expect(matchesTraction(base, 'revenue')).toBe(true);
    expect(matchesTraction(base, 'customers')).toBe(false);
    expect(matchesTraction(base, 'users')).toBe(true);
    expect(matchesTraction(null, 'users')).toBe(false);
  });
});

describe('keyMetrics', () => {
  it('lists filled metrics and skips blank custom ones', () => {
    expect(keyMetrics(base)).toEqual([
      { label: 'Monthly revenue', value: '₹1.5 L' },
      { label: 'Active users', value: '1,200' },
      { label: 'Monthly growth', value: '12.5%' },
      { label: 'LOIs', value: '3 signed' },
    ]);
  });
});

describe('investorReadiness', () => {
  it('scores an empty profile at 0 and lists what to add', () => {
    const r = investorReadiness({ startup: { description: '' }, fundraising: null, documents: [], teamSize: 1 });
    expect(r.score).toBe(0);
    expect(r.items.every((i) => !i.done)).toBe(true);
  });

  it('counts deck, documents, metrics and text fields', () => {
    const r = investorReadiness({
      startup: { description: 'x'.repeat(100) },
      fundraising: { ...base, traction_summary: 'Pilots', use_of_funds: 'Hiring', team_highlights: 'Ex-founders' },
      documents: [
        { category: 'investor_facing', document_type: 'pitch_deck' },
        { category: 'investor_facing', document_type: 'financials' },
      ],
      teamSize: 1,
    });
    expect(r.score).toBe(100);
  });
});

describe('dataRoomPath', () => {
  it('puts the uploader first and the startup second, as storage policies expect', () => {
    expect(dataRoomPath('uid', 'sid', 'deck.pdf', 1)).toBe('uid/sid/1-deck.pdf');
  });
});

describe('notification emails', () => {
  it('sends data room requests to the data room page', () => {
    const plan = planNotificationEmail({
      user_id: 'u',
      type: 'data_room_request',
      title: 'Asha asked to see the Alpha data room',
      data: { link: '/workspace/data-room', data_room_request_id: 'r1' },
    });
    expect(plan.category).toBe('pitch_requests');
    expect(plan.ctaPath).toBe('/workspace/data-room');
  });

  it('links granted access to the startup page', () => {
    const plan = planNotificationEmail({
      user_id: 'u',
      type: 'data_room_access_granted',
      title: 'Alpha shared its data room with you',
      data: { link: '/startup/alpha?tab=fundraising', access_id: 'a1', startup_id: 's1' },
    });
    expect(plan.ctaPath).toBe('/startup/alpha?tab=fundraising');
  });
});

describe('navigation', () => {
  it('gives founders a fundraising section and investors a shortlist', () => {
    const founder = navHrefs(getNavGroups('founder'));
    expect(founder).toEqual(expect.arrayContaining(['/workspace/fundraising', '/workspace/data-room', '/investments']));
    const investor = navHrefs(getNavGroups('investor'));
    expect(investor).toContain('/shortlist');
  });

  it('shows workspace management only to team members who manage the startup', () => {
    expect(navHrefs(getNavGroups('talent'))).not.toContain('/workspace/recruitment');
    expect(navHrefs(getNavGroups('talent', true))).toContain('/workspace/recruitment');
  });
});
