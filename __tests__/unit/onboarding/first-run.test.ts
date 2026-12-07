import { founderSteps, investorSteps, progress, talentSteps } from '@/lib/onboarding/first-run';

describe('first-run checklist', () => {
  it('marks founder steps from facts', () => {
    const steps = founderSteps({
      hasBio: true, hasStartup: true, hasFundraising: true, documents: 1, roles: 0,
      teamSize: 1, verificationRequested: false, cohortApplied: false,
    });
    expect(progress(steps)).toEqual({ done: 3, total: 7, percent: 43 });
    expect(steps.find((s) => !s.done)?.key).toBe('team');
  });

  it('talent needs 3 skills', () => {
    const steps = talentSteps({ skills: 2, hasHeadline: true, hasLinks: false, hasResume: false, saved: 0, applications: 0 });
    expect(steps[0].done).toBe(false);
  });

  it('investor steps link to their own profile', () => {
    const steps = investorSteps({ hasThesis: false, hasPreferences: true, shortlisted: 0, rsvped: false }, 'p1');
    expect(steps[0].href).toBe('/investor/p1');
    expect(progress(steps).done).toBe(1);
  });
});
