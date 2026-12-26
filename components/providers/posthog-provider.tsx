'use client';

import { useEffect } from 'react';
import { analyticsService } from '@/lib/services/analytics.service';
import { useAuthStore } from '@/lib/store/useAuthStore';

export function PostHogProvider({ children }: { children: React.ReactNode }) {
  const { user, role } = useAuthStore();
  const userId = user?.id;

  useEffect(() => {
    // Initialize PostHog
    analyticsService.init();
  }, []);

  useEffect(() => {
    // Identify user when auth state changes
    // "No user" is also true while the session loads, so signing out (useAuthStore)
    // does the reset; doing it here gave every visitor a new id on every page load.
    if (userId) analyticsService.identify(userId, role ? { role } : undefined);
  }, [userId, role]);

  // Pageviews are captured by posthog-js itself (capture_pageview in analyticsService.init).
  return <>{children}</>;
}
