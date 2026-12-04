# Environment Variables Guide

This document outlines all environment variables required to run AlloySphere locally and in production.

## Required Variables

These variables must be set in your `.env.local` for local development, and in Vercel for Preview/Production deployments.

### Supabase Connection
* **`NEXT_PUBLIC_SUPABASE_URL`**
  * **Purpose**: The REST URL for your Supabase project. Used by both the client and server to fetch data.
  * **Where Used**: `lib/supabase/client.ts`, `lib/supabase/server.ts`, `lib/supabase/middleware.ts`
  * **Example**: `https://xyzcompany.supabase.co`
* **`NEXT_PUBLIC_SUPABASE_ANON_KEY`**
  * **Purpose**: The public anonymous key for Supabase. Safe to expose to the browser.
  * **Where Used**: `lib/supabase/client.ts`, `lib/supabase/server.ts`, `lib/supabase/middleware.ts`
  * **Example**: `eyJhbGciOiJIUzI1NiIsInR...`

### Application Settings
* **`NEXT_PUBLIC_APP_URL`**
  * **Purpose**: The base URL of the application. Used for absolute links, canonical URLs, sitemap/robots generation, social sharing, and redirect validation.
  * **Where Used**: Authentication redirects, metadata generation (`lib/seo/config.ts`).
  * **Example**: `http://localhost:3000` (Local) or `https://alloysphere.online` (Prod)
* **`NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION`** (Optional / Production SEO)
  * **Purpose**: Google Search Console HTML meta tag verification token (`<meta name="google-site-verification" ... />`). Never hardcode private tokens in code.
  * **Where Used**: `lib/seo/config.ts`, `app/layout.tsx`
  * **Example**: `your-gsc-verification-token`

## Optional / Future Integrations

These variables are categorized for upcoming production analytics, tracking, and transactional emails.

### Authentication Providers
* **`GOOGLE_CLIENT_ID`**
  * **Purpose**: Used for Google OAuth login. Note: Supabase handles the actual OAuth flow, so this is typically configured directly in the Supabase Dashboard, but may be used by custom clients.
* **`GOOGLE_CLIENT_SECRET`**
  * **Purpose**: Companion to the Client ID. Kept secret.

### Analytics & Monitoring (Production Only)
* **`POSTHOG_KEY`**
  * **Purpose**: Product analytics tracking.
  * **Example**: `phc_abc123...`
* **`SENTRY_DSN`**
  * **Purpose**: Error tracking and performance monitoring.
  * **Example**: `https://abc@xyz.ingest.sentry.io/123`

### Communications (Production Only)
* **`RESEND_API_KEY`**
  * **Purpose**: Used to send transactional emails (welcome emails, notifications).
  * **Example**: `re_123456789...`

### Payments (Razorpay)
Paid plans stay off until `NEXT_PUBLIC_BILLING_ENABLED=true`. Prices live in `lib/billing/plans.ts` and the `public.plans` table.

* **`NEXT_PUBLIC_BILLING_ENABLED`**: `true` opens checkout on `/pricing`. Leave unset during free early access.
* **`NEXT_PUBLIC_RAZORPAY_KEY_ID`**: Razorpay key id (`rzp_live_...` or `rzp_test_...`).
* **`RAZORPAY_KEY_SECRET`**: Razorpay key secret. Server only.
* **`RAZORPAY_WEBHOOK_SECRET`**: secret set on the webhook `https://alloysphere.online/api/webhooks/razorpay` in the Razorpay dashboard. Events: `payment.captured`, `order.paid`, `subscription.authenticated`, `subscription.activated`, `subscription.charged`, `subscription.pending`, `subscription.halted`, `subscription.cancelled`, `subscription.completed`.
* **`RAZORPAY_PLAN_FOUNDER_PRO_MONTHLY`**: Razorpay plan id for ₹499 / month.
* **`RAZORPAY_PLAN_FOUNDER_PRO_YEARLY`**: Razorpay plan id for ₹4,999 / year.
* **`RAZORPAY_PLAN_FOUNDER_PRO_EARLY_MONTHLY`**: Razorpay plan id for ₹299 / month (first 100 founders).
* **`RAZORPAY_PLAN_INVESTOR_PRO_MONTHLY`** / **`RAZORPAY_PLAN_INVESTOR_PRO_YEARLY`**: for later; Investor Pro is not purchasable yet.

Free-plan limits (1 startup, 10 AI assists a month for founders) are enforced only after running
`update public.billing_settings set enforce_free_limits = true;` in the Supabase SQL editor.

## Security Warning
> [!CAUTION]
> **NEVER** commit `.env`, `.env.local`, `.env.production`, or any file containing real keys (especially Service Role keys or Client Secrets) to version control. They are ignored in `.gitignore` by default.
