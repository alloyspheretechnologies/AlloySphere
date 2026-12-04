'use client';

import { useEffect } from 'react';
import { analyticsService } from '@/lib/services/analytics.service';
import { useAuthStore } from '@/lib/store/useAuthStore';

export function PostHogProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuthStore();

  useEffect(() => {
    // Initialize PostHog
    analyticsService.init();
  }, []);

  useEffect(() => {
    // Identify user when auth state changes
    if (user) {
      analyticsService.identify(user.id, {
        email: user.email,
        name: user.user_metadata?.full_name,
      });
    } else {
      analyticsService.reset();
    }
  }, [user]);

  // Pageviews are captured by posthog-js itself (capture_pageview: true in analyticsService.init).
  return <>{children}</>;
}
