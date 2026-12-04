import * as Sentry from "@sentry/nextjs";

const isProd = process.env.NODE_ENV === "production";
const rawRate = process.env.SENTRY_TRACES_SAMPLE_RATE?.trim();
const configuredRate = rawRate ? Number(rawRate) : NaN;

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  enabled: Boolean(process.env.NEXT_PUBLIC_SENTRY_DSN),
  environment: process.env.VERCEL_ENV ?? process.env.NODE_ENV,
  // Tracing every request gets expensive quickly; errors are always captured.
  tracesSampleRate:
    Number.isFinite(configuredRate) && configuredRate >= 0 && configuredRate <= 1
      ? configuredRate
      : isProd ? 0.05 : 1,
  debug: false,
});
