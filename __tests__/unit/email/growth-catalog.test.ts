import { planNotificationEmail, resolveCtaPath } from '@/lib/email/catalog';

describe('growth notification emails', () => {
  it('investor digest goes to Discover under network emails', () => {
    const plan = planNotificationEmail({
      user_id: 'u', type: 'investor_digest', title: '3 startups matching your thesis this week',
      body: 'New or updated on AlloySphere: A, B, C.', data: { week: '2026-50', link: '/discover?thesis=1' },
    });
    expect(plan.category).toBe('network');
    expect(plan.ctaPath).toBe('/discover?thesis=1');
  });

  it('applicant reminders always open recruitment', () => {
    const plan = planNotificationEmail({ user_id: 'u', type: 'applicant_waiting', title: '2 applicants are waiting', data: { startup_id: 's', link: '/x' } });
    expect(plan.category).toBe('applications');
    expect(plan.ctaPath).toBe('/workspace/recruitment');
  });

  it('cohort links are allowed', () => {
    expect(resolveCtaPath('/cohort', '/home')).toBe('/cohort');
  });

  it('an interview invite counts as application news, not network activity', () => {
    const plan = planNotificationEmail({
      user_id: 'u', type: 'application_updated', title: 'Interview invite',
      data: { application_id: 'a1', status: 'interview', link: '/applications' },
    });
    expect(plan.category).toBe('applications');
    expect(plan.ctaPath).toBe('/applications');
  });
});
