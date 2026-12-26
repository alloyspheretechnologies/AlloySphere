const mockPosthog = { init: jest.fn(), capture: jest.fn(), identify: jest.fn(), reset: jest.fn() };
jest.mock('posthog-js', () => ({ __esModule: true, default: mockPosthog }));

const load = () => {
  let service!: typeof import('@/lib/services/analytics.service').analyticsService;
  jest.isolateModules(() => {
    service = jest.requireActual('@/lib/services/analytics.service').analyticsService;
  });
  return service;
};

describe('analyticsService', () => {
  const key = process.env.NEXT_PUBLIC_POSTHOG_KEY;
  beforeEach(() => {
    jest.clearAllMocks();
    localStorage.clear();
    process.env.NEXT_PUBLIC_POSTHOG_KEY = 'phc_test';
  });
  afterAll(() => {
    process.env.NEXT_PUBLIC_POSTHOG_KEY = key;
  });

  it('counts an event sent before the provider started', () => {
    load().track('application_sent');
    expect(mockPosthog.init).toHaveBeenCalledTimes(1);
    expect(mockPosthog.capture).toHaveBeenCalledWith('application_sent', undefined);
  });

  it('counts every page of a single-page app', () => {
    load().init();
    expect(mockPosthog.init.mock.calls[0][1]).toMatchObject({ capture_pageview: 'history_change', autocapture: false });
  });

  it('counts a sign-up once', () => {
    const service = load();
    service.trackOnce('user-1', 'signup_completed', { role: 'founder' });
    service.trackOnce('user-1', 'signup_completed', { role: 'founder' });
    expect(mockPosthog.capture).toHaveBeenCalledTimes(1);
  });
});
