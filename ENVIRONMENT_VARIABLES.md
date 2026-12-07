# Environment Variables

Set these in `.env.local` for local development and in **Vercel → Project → Settings → Environment Variables** for Production and Preview. Mark the secret ones as Sensitive in Vercel. Redeploy after any change: `NEXT_PUBLIC_*` values are baked into the build.

Only `NEXT_PUBLIC_*` values reach the browser. Never put a secret behind a `NEXT_PUBLIC_` name.

## Required in production

| Variable | Production value | Secret | Used for |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | `https://<project-ref>.supabase.co` | No | Supabase client and server |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | anon key from Supabase → Project Settings → API | No | Supabase client and server (protected by RLS) |
| `SUPABASE_SERVICE_ROLE_KEY` | service_role key | **Yes** | Account deletion, notification webhook, public SEO pages |
| `NEXT_PUBLIC_APP_URL` | `https://alloysphere.online` | No | Canonical URLs, sitemap, robots, metadata (`lib/seo/config.ts`) |
| `NEXT_PUBLIC_SITE_URL` | `https://alloysphere.online` | No | Links inside notification emails |
| `WEBHOOK_SECRET` | random string, at least 24 characters (`openssl rand -base64 32`) | **Yes** | Authorizes the Supabase database webhook to `/api/webhooks/notifications` |
| `RESEND_API_KEY` | `re_…` | **Yes** | Email from `notifications@alloysphere.online` (domain must be verified in Resend) |

## Recommended

| Variable | Value | Secret | Used for |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_SENTRY_DSN` | Sentry project DSN | No | Error monitoring |
| `SENTRY_AUTH_TOKEN` | Sentry auth token | **Yes** | Source map upload at build time (the Vercel Sentry integration can set it) |
| `NEXT_PUBLIC_POSTHOG_KEY` | `phc_…` | No | Product analytics |
| `NEXT_PUBLIC_POSTHOG_HOST` | `https://us.i.posthog.com` or `https://eu.i.posthog.com` | No | Product analytics region |
| `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` | token only (the `content` value) | No | Search Console HTML-tag verification. Not needed if you verify with a DNS TXT record |
| `NEXT_PUBLIC_SITE_NAME` | `AlloySphere` | No | Site name in metadata (defaults to AlloySphere) |

## AI

The AI routes use the Vercel AI Gateway. On Vercel it authenticates automatically through OIDC; enable AI Gateway on the Vercel team and add credits. Off Vercel (or locally), set `AI_GATEWAY_API_KEY` (secret).

**Free option (no card):** set `GOOGLE_GENERATIVE_AI_API_KEY` (secret) to a Google Gemini API key from https://aistudio.google.com/apikey. When it is set, every AI feature uses Gemini (`gemini-3.8-flash` by default; override with `GEMINI_MODEL`) and the AI Gateway is not used. Free-tier limits are per Google project and shown in AI Studio; on the free tier Google may use prompts to improve its products.

## Not Vercel variables

`GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are entered in **Supabase → Authentication → Sign In / Providers → Google**, not in Vercel, because Supabase runs the OAuth flow. See `GOOGLE_AUTH_SETUP.md`.

## Rate limiting

| Variable | Value | Secret | Used for |
| --- | --- | --- | --- |
| `UPSTASH_REDIS_REST_URL` | Upstash Redis REST URL | No | Shared rate limits for AI, auth, billing and email routes. Without it, limits are per server instance only and the AI routes fail closed. See `docs/security/RUNBOOK.md` |
| `UPSTASH_REDIS_REST_TOKEN` | Upstash Redis REST token | **Yes** | As above |

## Email

| Variable | Value | Secret | Used for |
| --- | --- | --- | --- |
| `EMAIL_FROM` | `AlloySphere <notifications@alloysphere.online>` (default) | No | Sender for notification, product update and receipt emails |
| `EMAIL_REPLY_TO` | `support@alloysphere.online` (default) | No | Where replies to those emails go |

See `docs/email/SETUP.md` for the Resend domain, the database webhook and the email migration.

## Payments (Razorpay)

Paid plans stay off until `NEXT_PUBLIC_BILLING_ENABLED=true`. Prices live in `lib/billing/plans.ts` and the `public.plans` table.

| Variable | Value | Secret | Used for |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_BILLING_ENABLED` | `true` to open checkout on `/pricing`; leave unset during free early access | No | Turns paid plans on |
| `NEXT_PUBLIC_RAZORPAY_KEY_ID` | `rzp_live_…` or `rzp_test_…` | No | Razorpay Checkout |
| `RAZORPAY_KEY_SECRET` | Razorpay key secret | **Yes** | Creating orders and subscriptions, verifying payments |
| `RAZORPAY_WEBHOOK_SECRET` | secret set on the webhook `https://alloysphere.online/api/webhooks/razorpay` | **Yes** | Verifying webhooks. Events: `payment.captured`, `order.paid`, `subscription.authenticated`, `subscription.activated`, `subscription.charged`, `subscription.pending`, `subscription.halted`, `subscription.cancelled`, `subscription.completed` |
| `RAZORPAY_PLAN_FOUNDER_PRO_MONTHLY` | Razorpay plan id | No | ₹499 / month |
| `RAZORPAY_PLAN_FOUNDER_PRO_YEARLY` | Razorpay plan id | No | ₹4,999 / year |
| `RAZORPAY_PLAN_FOUNDER_PRO_EARLY_MONTHLY` | Razorpay plan id | No | ₹299 / month (first 100 founders) |
| `RAZORPAY_PLAN_INVESTOR_PRO_MONTHLY`, `RAZORPAY_PLAN_INVESTOR_PRO_YEARLY` | Razorpay plan ids | No | For later; Investor Pro is not purchasable yet |

Free-plan limits (1 startup, 10 AI assists a month for founders) are enforced only after running
`update public.billing_settings set enforce_free_limits = true;` in the Supabase SQL editor.

## Security

Never commit `.env`, `.env.local`, `.env.production` or any file with real keys. They are ignored by `.gitignore`.

## Growth features (Dec 2026)

| Variable | Where | Purpose |
|---|---|---|
| `CRON_SECRET` | Vercel (Production) | Random string, 16+ characters. Vercel Cron sends it to `/api/cron/daily`, which queues applicant reminders and weekly investor digests. Without it the job refuses every call. |
| `ADMIN_EMAILS` | Vercel (Production) | Comma-separated email addresses allowed into `/admin` to review cohort applications and startup verifications. Server-only. |
