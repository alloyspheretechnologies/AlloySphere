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
| `RESEND_API_KEY` | `re_…` | **Yes** | Transactional email from `noreply@alloysphere.online` (domain must be verified in Resend) |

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

## Not Vercel variables

`GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are entered in **Supabase → Authentication → Sign In / Providers → Google**, not in Vercel, because Supabase runs the OAuth flow. See `GOOGLE_AUTH_SETUP.md`.

## Security

Never commit `.env`, `.env.local`, `.env.production` or any file with real keys. They are ignored by `.gitignore`.
