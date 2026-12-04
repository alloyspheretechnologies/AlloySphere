import * as Sentry from "@sentry/nextjs";

/**
 * Browser-side Sentry setup. Next.js 16 builds with Turbopack, which loads this
 * file before the app becomes interactive; the old `sentry.client.config.ts`
 * is only injected by webpack builds, so browser errors were never reported.
 *
 * Sample rates are kept low in production so that tracing and session replay
 * stay affordable as traffic grows. Errors themselves are always captured.
 */
const isProd = process.env.NODE_ENV === "production";

function rate(value: string | undefined, fallback: number): number {
  if (!value?.trim()) return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 && parsed <= 1 ? parsed : fallback;
}

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  enabled: Boolean(process.env.NEXT_PUBLIC_SENTRY_DSN),
  environment: process.env.NEXT_PUBLIC_VERCEL_ENV ?? process.env.NODE_ENV,
  tracesSampleRate: rate(process.env.NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE, isProd ? 0.05 : 1),
  replaysSessionSampleRate: rate(process.env.NEXT_PUBLIC_SENTRY_REPLAY_SAMPLE_RATE, isProd ? 0.01 : 0),
  replaysOnErrorSampleRate: 1.0,
  integrations: [Sentry.replayIntegration()],
});

// Lets Sentry trace client-side navigations between pages.
export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
