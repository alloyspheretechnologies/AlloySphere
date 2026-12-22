/** @jest-environment node */
import { createHash } from 'node:crypto';
import { investorFit } from '@/lib/automation/investor-fit';
import { pickRoles, usableNote } from '@/lib/automation/autopilot';
import { deckReadingAllowed } from '@/lib/automation/pitch-report';
import { firstIssue, jobPostSchema } from '@/lib/automation/types';
import { isAllowedRedirect, redirectMatches, redirectWith, verifyPkce } from '@/lib/mcp/oauth';
import { planNotificationEmail } from '@/lib/email/catalog';

describe('investorFit', () => {
  const prefs = { preferred_industries: ['Fintech'], preferred_stages: ['mvp'], check_size_min: 25_000 };
  it('matches sector, stage and round size', () => {
    const fit = investorFit({ industry: 'Fintech / Payments', stage: 'mvp', ask_amount: 50_00_000, currency: 'INR' }, prefs);
    expect([fit.matches, fit.misses]).toEqual([3, 0]);
  });
  it('flags a smallest ticket bigger than the round', () => {
    const fit = investorFit({ industry: 'Agritech', stage: 'mvp', ask_amount: 10_00_000, currency: 'INR' }, prefs);
    expect(fit.checks.map((c) => c.status)).toEqual(['miss', 'match', 'miss']);
  });
  it('says unknown, not match, when details are missing', () => {
    expect(investorFit({}, prefs).checks.every((c) => c.status === 'unknown')).toBe(true);
    expect(investorFit({ industry: 'Fintech', stage: 'mvp' }, null).checks.every((c) => c.status === 'unknown')).toBe(true);
  });
});

describe('auto-apply rules', () => {
  const role = (id: string, over = {}) => ({
    id, title: 'React Developer', description: '', required_skills: ['React'], commitment: 'internship', pay_unpaid: false,
    created_at: '2026-12-01', startup: { id: 's', name: 'S', owner_id: 'owner' }, ...over,
  });
  const me = { id: 'me', skills: ['React'], headline: 'React developer' };
  const rules = { apply_min_score: 75, apply_commitments: [] as string[], apply_include_unpaid: false };
  const ids = (roles: ReturnType<typeof role>[], r = rules, exclude = new Set<string>()) => pickRoles(roles, me, r, exclude).map((m) => m.role.id);

  it('keeps only roles above the score', () => {
    expect(ids([role('a'), role('b', { title: 'Accountant', required_skills: ['Tally'] })])).toEqual(['a']);
  });
  it('leaves out unpaid roles, own roles, past roles and other role types', () => {
    const roles = [role('unpaid', { pay_unpaid: true }), role('own', { startup: { id: 's', name: 'S', owner_id: 'me' } }), role('past'), role('ok')];
    expect(ids(roles, rules, new Set(['past']))).toEqual(['ok']);
    expect(ids(roles, { ...rules, apply_include_unpaid: true }, new Set(['past']))).toEqual(['unpaid', 'ok']);
    expect(ids(roles, { ...rules, apply_commitments: ['full_time'] })).toEqual([]);
  });
  it('never sends an unfinished note', () => {
    expect(usableNote('I am [your name] and I would love to join.')).toBeNull();
    expect(usableNote('Hi')).toBeNull();
    expect(usableNote('  I built two React apps last year.  ')).toBe('I built two React apps last year.');
  });
});

describe('role drafts', () => {
  const draft = { title: 'Backend Developer', description: 'Build and run our payments backend.', commitment: 'full_time' };
  it('needs pay, or an honest unpaid flag', () => {
    const r = jobPostSchema.safeParse(draft);
    expect(r.success ? '' : firstIssue(r.error)).toMatch(/pay range/);
    expect(jobPostSchema.safeParse({ ...draft, unpaid: true }).success).toBe(true);
    expect(jobPostSchema.safeParse({ ...draft, salary_min: 9, salary_max: 3 }).success).toBe(false);
  });
});

describe('pitch decks', () => {
  const env = process.env;
  afterEach(() => { process.env = env; });
  it('never go to the free Gemini tier', () => {
    process.env = { ...env, GOOGLE_GENERATIVE_AI_API_KEY: 'k', GEMINI_PAID_TIER: '' };
    expect(deckReadingAllowed()).toBe(false);
    process.env = { ...env, GOOGLE_GENERATIVE_AI_API_KEY: 'k', GEMINI_PAID_TIER: 'true' };
    expect(deckReadingAllowed()).toBe(true);
  });
});

describe('connector sign-in', () => {
  it('allows https and loopback addresses only', () => {
    expect(isAllowedRedirect('https://claude.ai/api/mcp/auth_callback')).toBe(true);
    expect(isAllowedRedirect('http://127.0.0.1:5555/callback')).toBe(true);
    for (const bad of ['http://evil.example/cb', 'javascript:alert(1)', 'https://user:pw@claude.ai/', 'https://claude.ai/#x', 'cursor://x']) {
      expect(isAllowedRedirect(bad)).toBe(false);
    }
  });
  it('matches exactly, ignoring only the port of a loopback address', () => {
    expect(redirectMatches(['http://localhost:1/callback'], 'http://localhost:999/callback')).toBe(true);
    expect(redirectMatches(['http://localhost:1/callback'], 'http://localhost:999/other')).toBe(false);
    expect(redirectMatches(['https://claude.ai/cb'], 'https://claude.ai/cb2')).toBe(false);
    expect(redirectMatches(['https://claude.ai/cb'], 'https://claude.ai:8443/cb')).toBe(false);
  });
  it('checks PKCE', () => {
    const verifier = 'v'.repeat(50);
    const challenge = createHash('sha256').update(verifier).digest('base64url');
    expect(verifyPkce(verifier, challenge)).toBe(true);
    expect(verifyPkce('w'.repeat(50), challenge)).toBe(false);
    expect(verifyPkce('short', challenge)).toBe(false);
  });
  it('keeps the query of the client address', () => {
    expect(redirectWith('https://a.example/cb?x=1', { code: 'c', state: null })).toBe('https://a.example/cb?x=1&code=c');
  });
});

it('emails link to the drafts page', () => {
  const plan = planNotificationEmail({ user_id: 'u', type: 'ai_drafts_ready', title: '2 applications are ready', data: { link: '/automation' } });
  expect(plan).toMatchObject({ ctaPath: '/automation', category: 'applications' });
});
