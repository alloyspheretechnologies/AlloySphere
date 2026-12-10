/**
 * Environment variable validation.
 *
 * `validateServerEnv()` runs once at server start (see instrumentation.ts) so a
 * misconfigured deployment fails loudly in the logs instead of silently falling
 * back to insecure defaults. Values are never printed, only the names of
 * missing or malformed variables.
 *
 * Rules:
 * - Only variables prefixed with NEXT_PUBLIC_ may ever reach the browser.
 * - Secrets (service-role key, webhook secret, email/AI/payment keys) must be
 *   read only from server code. Files that read them import 'server-only'.
 */
import { z } from 'zod';

const url = z.string().trim().url();
const nonEmpty = z.string().trim().min(1);

/** Public variables. Safe to expose to the browser. */
export const publicEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: url,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: nonEmpty,
  NEXT_PUBLIC_SITE_URL: url.optional(),
  NEXT_PUBLIC_APP_URL: url.optional(),
  NEXT_PUBLIC_SENTRY_DSN: url.optional(),
  NEXT_PUBLIC_POSTHOG_KEY: nonEmpty.optional(),
  NEXT_PUBLIC_POSTHOG_HOST: url.optional(),
});

/**
 * Server-only variables. Required ones are required in production; optional
 * ones disable the matching feature when absent.
 */
export const serverEnvSchema = z.object({
  /** Needed for account deletion and the notification webhook. */
  SUPABASE_SERVICE_ROLE_KEY: nonEmpty.optional(),
  /** Shared secret for the Supabase database webhook -> /api/webhooks/notifications. The webhook rejects all calls without it. */
  WEBHOOK_SECRET: z.string().trim().min(24, 'must be at least 24 characters').optional(),
  RESEND_API_KEY: nonEmpty.optional(),
  /** Sender, e.g. "AlloySphere <notifications@alloysphere.online>". The domain must be verified in Resend. */
  EMAIL_FROM: nonEmpty.optional(),
  /** Where replies to notification emails go. Defaults to the support address. */
  EMAIL_REPLY_TO: z.string().trim().email().optional(),
  /** Vercel AI Gateway key (or OIDC on Vercel). Optional: AI routes fail closed without it. */
  AI_GATEWAY_API_KEY: nonEmpty.optional(),
  /** Distributed rate limiting (Upstash Redis REST). Strongly recommended in production. */
  UPSTASH_REDIS_REST_URL: url.optional(),
  UPSTASH_REDIS_REST_TOKEN: nonEmpty.optional(),
  /** Payments (not yet integrated in this codebase). Server-only when added. */
  RAZORPAY_KEY_SECRET: nonEmpty.optional(),
  RAZORPAY_WEBHOOK_SECRET: nonEmpty.optional(),
  /** Video (not yet integrated in this codebase). Server-only when added. */
  LIVEKIT_API_KEY: nonEmpty.optional(),
  LIVEKIT_API_SECRET: nonEmpty.optional(),
});

/** Secret variable names that must never carry the NEXT_PUBLIC_ prefix. */
const SECRET_NAME_PATTERN = /(SERVICE_ROLE|SECRET|PRIVATE|RESEND|RAZORPAY_KEY_SECRET|LIVEKIT_API_SECRET|AWS_SECRET|GEMINI|OPENAI|ANTHROPIC|AI_GATEWAY)/i;

export interface EnvReport {
  ok: boolean;
  /** Missing/invalid variables that break the app outright. */
  fatal: string[];
  missing: string[];
  invalid: string[];
  leakedPublic: string[];
  warnings: string[];
}

function collect(
  schema: z.ZodObject<z.ZodRawShape>,
  env: Record<string, string | undefined>,
  report: EnvReport,
) {
  const result = schema.safeParse(env);
  if (result.success) return;
  for (const issue of result.error.issues) {
    const name = String(issue.path[0]);
    if (env[name] === undefined || env[name] === '') report.missing.push(name);
    else report.invalid.push(name);
  }
}

export function checkEnv(env: Record<string, string | undefined> = process.env): EnvReport {
  const report: EnvReport = { ok: true, fatal: [], missing: [], invalid: [], leakedPublic: [], warnings: [] };

  collect(publicEnvSchema, env, report);
  collect(serverEnvSchema, env, report);
  report.fatal = [...report.missing, ...report.invalid].filter((n) => n in publicEnvSchema.shape);

  if (!env.SUPABASE_SERVICE_ROLE_KEY) report.missing.push('SUPABASE_SERVICE_ROLE_KEY');
  if (!env.WEBHOOK_SECRET) report.missing.push('WEBHOOK_SECRET');

  for (const name of Object.keys(env)) {
    if (name.startsWith('NEXT_PUBLIC_') && SECRET_NAME_PATTERN.test(name)) {
      report.leakedPublic.push(name);
    }
  }

  if (!env.UPSTASH_REDIS_REST_URL || !env.UPSTASH_REDIS_REST_TOKEN) {
    report.warnings.push(
      'UPSTASH_REDIS_REST_URL/TOKEN not set: rate limits fall back to per-instance memory and are not shared across serverless instances.',
    );
  }
  if (env.VERCEL_ENV === 'preview' && env.SUPABASE_SERVICE_ROLE_KEY) {
    report.warnings.push(
      'Preview deployment has SUPABASE_SERVICE_ROLE_KEY: previews should use a separate Supabase project or no service-role key, so a preview can never touch production data.',
    );
  }
  if (!env.RESEND_API_KEY) {
    report.warnings.push('RESEND_API_KEY not set: transactional emails are disabled.');
  }

  report.ok = report.missing.length === 0 && report.invalid.length === 0 && report.leakedPublic.length === 0;
  report.fatal.push(...report.leakedPublic);
  return report;
}

/**
 * Validate at startup. Problems are always logged by name. In production the
 * server refuses to start only for fatal problems: the core Supabase variables
 * missing, or a secret exposed through a NEXT_PUBLIC_ variable. Missing
 * feature secrets (webhook secret, service-role key, email key) make only
 * those features fail closed, so a deploy does not take the whole site down.
 */
export function validateServerEnv(env: Record<string, string | undefined> = process.env) {
  const report = checkEnv(env);
  const isProd = env.NODE_ENV === 'production' && env.VERCEL_ENV !== 'preview' && env.CI !== 'true';

  for (const w of report.warnings) console.warn(`[env] ${w}`);
  if (report.ok) return report;

  const parts = [
    report.missing.length ? `missing: ${report.missing.join(', ')}` : '',
    report.invalid.length ? `invalid: ${report.invalid.join(', ')}` : '',
    report.leakedPublic.length
      ? `secret-looking variables exposed to the browser via NEXT_PUBLIC_: ${report.leakedPublic.join(', ')}`
      : '',
  ].filter(Boolean);
  const message = `[env] Environment configuration problem (${parts.join('; ')}). See .env.example.`;

  if (isProd && report.fatal.length > 0) throw new Error(message);
  console.error(message);
  return report;
}
