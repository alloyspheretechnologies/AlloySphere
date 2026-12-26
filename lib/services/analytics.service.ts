import posthog from 'posthog-js';

// Every product event the app sends. Send ids, roles and counts only: never
// names, emails or anything a person wrote.
export type AnalyticsEvent = 
  // Sign-up
  | 'signup_completed' 
  | 'onboarding_completed'
  // The steps that lead to a successful connection
  | 'role_posted'
  | 'application_sent'
  | 'application_accepted'
  | 'pitch_request_sent'
  | 'connection_accepted'
  | 'update_published'
  | 'task_created'
  | 'task_completed'
  // Startup
  | 'startup_created';

class AnalyticsService {
  private isInitialized = false;

  init() {
    if (typeof window !== 'undefined' && !this.isInitialized) {
      const apiKey = process.env.NEXT_PUBLIC_POSTHOG_KEY;
      const apiHost = process.env.NEXT_PUBLIC_POSTHOG_HOST || 'https://app.posthog.com';
      
      // Skip initialization if no real API key is configured
      if (!apiKey || apiKey === 'phc_placeholder') {
        return;
      }

      posthog.init(apiKey, {
        api_host: apiHost,
        autocapture: false, // We rely on explicit tracking
        // Next.js changes pages without a reload, so `true` would count only the first one.
        capture_pageview: 'history_change',
      });
      this.isInitialized = true;
    }
  }

  /** The auth user id and role are enough to follow a journey. Never pass a name or email. */
  identify(userId: string, traits?: { role: string }) {
    this.init();
    if (typeof window === 'undefined' || !this.isInitialized) return;
    posthog.identify(userId, traits);
  }

  track(event: AnalyticsEvent, properties?: Record<string, string | number | boolean | null>) {
    // A page's effects run before the provider's, so this may be the first call.
    this.init();
    if (typeof window === 'undefined' || !this.isInitialized) return;
    posthog.capture(event, properties);
  }

  /** `track`, at most once per browser for this key. */
  trackOnce(key: string, event: AnalyticsEvent, properties?: Record<string, string | number | boolean | null>) {
    if (typeof window === 'undefined') return;
    const flag = `alloysphere:sent:${event}:${key}`;
    try {
      if (localStorage.getItem(flag)) return;
      localStorage.setItem(flag, '1');
    } catch {
      // Storage blocked: better counted twice than not at all.
    }
    this.track(event, properties);
  }

  /** Only on a real sign-out: it gives the browser a new visitor id. */
  reset() {
    if (typeof window === 'undefined' || !this.isInitialized) return;
    posthog.reset();
  }
}

export const analyticsService = new AnalyticsService();
