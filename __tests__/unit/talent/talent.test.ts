import { validateRoleTitle, validateRoleDescription, tidyRoleTitle, parsePayRange } from '@/lib/talent/role-validation';
import { formatSalary, compensationSummary } from '@/lib/talent/compensation';
import { recommendRoles, scoreRole } from '@/lib/talent/matching';

describe('validateRoleTitle', () => {
  it.each(['C', 'AI', '   ', '123', '!!!!', 'xx'])('rejects junk title %p', (t) => {
    expect(validateRoleTitle(t).ok).toBe(false);
  });
  it.each(['Backend Engineer', 'UI/UX Designer', 'AI Engineer', 'Founding Full-Stack Engineer (Next.js)'])(
    'accepts %p',
    (t) => expect(validateRoleTitle(t).ok).toBe(true)
  );
  it('rejects overly long titles', () => {
    expect(validateRoleTitle('Engineer '.repeat(20)).ok).toBe(false);
  });
  it('rejects repeated characters', () => {
    expect(validateRoleTitle('Engineeeeer').ok).toBe(false);
  });
});

describe('tidyRoleTitle', () => {
  it('drops hiring filler and capitalises', () => {
    expect(tidyRoleTitle('Looking For AI Engineer')).toBe('AI Engineer');
    expect(tidyRoleTitle('  hiring:  a  backend engineer ')).toBe('Backend engineer');
  });
  it('keeps the title if stripping would leave too little', () => {
    expect(tidyRoleTitle('Hiring')).toBe('Hiring');
  });
});

describe('parsePayRange', () => {
  it('understands lakh and k shorthands', () => {
    expect(parsePayRange({ min: '6L', max: '10 lakh' })).toEqual({ ok: true, min: 600000, max: 1000000 });
    expect(parsePayRange({ min: '25k', max: '' })).toEqual({ ok: true, min: 25000, max: null });
    expect(parsePayRange({ min: '₹4,50,000', max: '' }).min).toBe(450000);
  });
  it('rejects max below min and nonsense', () => {
    expect(parsePayRange({ min: '10L', max: '6L' }).ok).toBe(false);
    expect(parsePayRange({ min: 'lots', max: '' }).ok).toBe(false);
  });
});

describe('formatSalary / compensationSummary', () => {
  it('formats INR ranges compactly', () => {
    expect(formatSalary({ salary_min: 600000, salary_max: 1000000, salary_period: 'year' })).toBe('₹6L–10L / year');
    expect(formatSalary({ salary_min: 15000, salary_max: 15000, salary_period: 'month' })).toBe('₹15k / month');
    expect(formatSalary({ salary_max: 800000 })).toBe('Up to ₹8L / year');
    expect(formatSalary({})).toBeNull();
  });
  it('is honest when pay is missing', () => {
    expect(compensationSummary({}).label).toBe('Pay not listed');
    expect(compensationSummary({ commitment: 'equity_only' }).label).toMatch(/Equity only/);
    expect(compensationSummary({ salary_min: 20000, salary_period: 'month', equity_range: '0.5%' }).label).toBe(
      'From ₹20k / month + 0.5% equity'
    );
  });
});

describe('recommendRoles', () => {
  const roles = [
    { id: 'c', title: 'C', required_skills: [], created_at: '2026-12-05' },
    { id: 'ai', title: 'AI Engineer', required_skills: ['Python', 'LLMs', 'PyTorch'], created_at: '2026-11-01' },
    { id: 'fe', title: 'Frontend Developer', required_skills: ['React', 'TypeScript'], created_at: '2026-11-20' },
    { id: 'design', title: 'Product Designer', required_skills: ['Figma'], created_at: '2026-12-01' },
  ];

  it('puts skill matches first, not the newest role', () => {
    const { matches, personalised } = recommendRoles(roles, { skills: ['python', 'LLM'] });
    expect(personalised).toBe(true);
    expect(matches[0].role.id).toBe('ai');
    expect(matches[0].matchedSkills).toEqual(['Python', 'LLMs']);
    expect(matches.map((m) => m.role.id)).not.toContain('c');
  });

  it('normalises aliases like reactjs and ts', () => {
    expect(scoreRole(roles[2], { skills: ['ReactJS', 'TS'] }).score).toBe(75);
  });

  it('leaves out roles already applied to', () => {
    const { matches } = recommendRoles(roles, { skills: ['Python'] }, { exclude: new Set(['ai']) });
    expect(matches.map((m) => m.role.id)).not.toContain('ai');
  });

  it('falls back to newest roles when the person has no skills', () => {
    const { matches, personalised } = recommendRoles(roles, { skills: [] });
    expect(personalised).toBe(false);
    expect(matches[0].role.id).toBe('c');
  });
});

import { daysSince, needsNudge, waitingLabel, STATUS_COPY } from '@/lib/talent/application-status';

describe('application status helpers', () => {
  const now = new Date('2026-12-06T12:00:00Z');
  it('counts whole days', () => {
    expect(daysSince('2026-12-01T12:00:00Z', now)).toBe(5);
    expect(waitingLabel(0)).toBe('today');
    expect(waitingLabel(1)).toBe('1 day ago');
  });
  it('nudges only open applications older than a week', () => {
    expect(needsNudge({ status: 'applied', applied_at: '2026-11-20T00:00:00Z' }, now)).toBe(true);
    expect(needsNudge({ status: 'applied', applied_at: '2026-12-04T00:00:00Z' }, now)).toBe(false);
    expect(needsNudge({ status: 'accepted', applied_at: '2026-11-01T00:00:00Z' }, now)).toBe(false);
    expect(needsNudge({ status: 'reviewing', applied_at: '2026-11-01T00:00:00Z', reviewed_at: '2026-12-05T00:00:00Z' }, now)).toBe(false);
  });
  it('uses kind words for a rejection', () => {
    expect(STATUS_COPY.rejected.label).toBe('Not selected');
  });
});

describe("validateRoleDescription", () => {
  it("needs a real description", () => {
    for (const bad of ["", "   ", "Build stuff", "x".repeat(40), "1234567890 1234567890 1234567890"]) {
      expect(validateRoleDescription(bad).ok).toBe(false);
    }
  });
  it("accepts one plain sentence", () => {
    expect(validateRoleDescription("Build our React app and talk to the first ten users.").ok).toBe(true);
  });
});
