import * as Sentry from '@sentry/nextjs';

/**
 * Runs once when a server instance starts.
 * - Validates environment variables (names only are logged, never values).
 * - Loads the Sentry config for the current runtime so server errors are
 *   reported to developers instead of shown to users.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { validateServerEnv } = await import('./lib/env');
    validateServerEnv();
    await import('./sentry.server.config');
  }

  if (process.env.NEXT_RUNTIME === 'edge') {
    await import('./sentry.edge.config');
  }
}

/** Forward unhandled request errors (server components, route handlers) to Sentry. */
export const onRequestError = Sentry.captureRequestError;
