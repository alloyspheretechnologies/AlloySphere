import { founderSteps, investorSteps, progress, talentSteps } from '@/lib/onboarding/first-run';

describe('first-run checklist', () => {
  it('marks founder steps from facts', () => {
    const steps = founderSteps({
      hasStartup: true, roles: 0, updates: 0, teamSize: 1,
    });
    expect(progress(steps)).toEqual({ done: 1, total: 4, percent: 25 });
    expect(steps.find((s) => !s.done)?.key).toBe('role');
  });

  it('talent needs 3 skills', () => {
    const steps = talentSteps({ skills: 2, hasHeadline: true, hasLinks: false, hasResume: false, saved: 0, applications: 0 });
    expect(steps[0].done).toBe(false);
  });

  it('investor steps link to their own profile', () => {
    const steps = investorSteps({ hasThesis: false, hasPreferences: true, shortlisted: 0, rsvped: false, demoDayOpen: true }, 'p1');
    expect(steps[0].href).toBe('/investor/p1');
    expect(progress(steps).done).toBe(1);
  });

  it('investors are not asked to RSVP while demo day has no date', () => {
    const facts = { hasThesis: false, hasPreferences: false, shortlisted: 0, rsvped: false, demoDayOpen: false };
    expect(investorSteps(facts, 'p1').some((s) => s.key === 'rsvp')).toBe(false);
    expect(investorSteps({ ...facts, rsvped: true }, 'p1').some((s) => s.key === 'rsvp')).toBe(true);
  });
});
