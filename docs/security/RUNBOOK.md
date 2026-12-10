# AlloySphere security runbook

Operational steps that live outside the code. Keep this file current when
infrastructure changes.

## 1. Applying the database hardening migration

`supabase/migrations/20261204000034_security_hardening.sql` is idempotent and
was tested against a local replica of the live schema (policies byte-identical
to production) with `scripts/test-rls.sh`.

The live project's migration history only records migrations up to `00024`,
although later objects (data room, pitch requests, waitlist) exist. Running
`supabase db push` would try to replay those and fail. Apply this file
directly instead:

1. Take a backup first (Dashboard > Database > Backups, or `pg_dump`).
2. Supabase Dashboard > SQL Editor > paste the file > Run. It runs in one
   transaction: it either applies fully or not at all.
3. Smoke test: sign in as a normal user, open messages, a startup page, jobs
   and pitch requests.
4. Re-run the Security Advisor (Dashboard > Advisors) and confirm the
   `security_definer_view`, `rls_disabled_in_public` and
   `anon_security_definer_function_executable` errors are gone.

Rollback: restore the backup from step 1. (Re-creating the old policies would
re-open the vulnerabilities, so there is no "down" migration.)

## 2. Granting or removing platform admin

Users can no longer make themselves admin (the database refuses it). An
operator grants it from the SQL Editor, which runs as a privileged role:

```sql
update public.profiles set role = 'admin'
where user_id = (select id from auth.users where email = 'person@alloysphere.online');
```

Remove it the same way with `role = 'founder'` (or their real role). Keep the
list of admins short and review it monthly:

```sql
select p.name, u.email from public.profiles p join auth.users u on u.id = p.user_id where p.role = 'admin';
```

## 3. Notification email webhook

1. Generate a secret: `openssl rand -base64 32`.
2. Vercel > Project > Settings > Environment Variables: `WEBHOOK_SECRET` =
   that value (Production and Preview). Redeploy.
3. Supabase > Database > Webhooks > the `notifications` INSERT webhook >
   HTTP headers: `Authorization: Bearer <same value>`.

Without the variable the endpoint rejects every call (fails closed).

## 4. Distributed rate limiting (Upstash)

1. Create a Redis database at upstash.com (region close to the Vercel region).
2. Copy the REST URL and REST token into Vercel as `UPSTASH_REDIS_REST_URL` and
   `UPSTASH_REDIS_REST_TOKEN`. Redeploy.
3. The startup log line `rate limits fall back to per-instance memory`
   disappears once configured.

Limits are defined in `lib/security/rate-limit.ts` (`RATE_LIMITS`).

## 5. Backups and recovery

Status as of 2026-12-04: **not verified**. Backups are configured in the
Supabase dashboard and could not be inspected from the repository.

To configure and verify:

1. Supabase > Project Settings > Billing: daily backups require the Pro plan
   (7 days retention on Pro, longer on Team/Enterprise). For a lower
   recovery point, enable the Point-in-Time Recovery add-on.
2. Supabase > Database > Backups: confirm a backup from the last 24 hours is
   listed.
3. Independent copy (recommended): a scheduled job that runs
   `supabase db dump --linked -f backup.sql` (schema) and
   `supabase db dump --linked --data-only -f data.sql`, stored encrypted in a
   private bucket that only the owner account can read. Never put database
   passwords or service keys in frontend code or in the repository.
4. Storage files (resumes, documents) are not included in database backups.
   Copy buckets periodically with the Storage API or `rclone`.

Restore test (do once now, then quarterly):

1. Create a new temporary Supabase project.
2. Restore the latest backup into it (Dashboard > Backups > Restore to new
   project, or `psql < backup.sql` then `data.sql`).
3. Check row counts of `profiles`, `startups`, `applications` against
   production; then delete the temporary project.
4. Record the date and result here.

| Date | Backup used | Result | By |
| ---- | ----------- | ------ | -- |
|      |             |        |    |

## 6. Rotating keys after a suspected leak

1. Supabase > Project Settings > API: rotate the JWT secret / service role key
   (this signs everyone out), update `SUPABASE_SERVICE_ROLE_KEY` and
   `NEXT_PUBLIC_SUPABASE_ANON_KEY` in Vercel, redeploy.
2. Rotate `RESEND_API_KEY`, `WEBHOOK_SECRET`, `AI_GATEWAY_API_KEY`, Upstash
   token the same way.
3. Check Supabase Auth logs and Vercel logs for the exposure window.

## 7. Edge functions

The functions in `supabase/functions/` were hardened in the repository, but the
deployed versions are the old ones until redeployed:

```bash
supabase functions deploy audit-log send-notification create-profile handle-application invite-member create-startup
supabase secrets set ALLOWED_ORIGINS=https://alloysphere.online,https://www.alloysphere.online
```

`generate-analytics` is deployed but has no source in this repository. Review it
in the dashboard or delete it if unused.

## 8. Vibe-coded app security checklist (Dec 2026 review)

Status of the 10 checks from the "security checks for vibe-coded applications"
field guide, reviewed 10 Dec 2026 against the code, the live database and the
Vercel project.

| # | Check | Where it lives | Status |
|---|-------|----------------|--------|
| 1 | Payment webhooks verified | `app/api/webhooks/razorpay/route.ts`, `lib/billing/razorpay.ts` | HMAC on the raw body, constant-time compare. Paid access only from the server. Amount and currency checked against our order (`markOrderPaid`). Event ids stored in `billing_webhook_events` (migration 00043) so replays apply once. |
| 2 | Preview links | Vercel Deployment Protection | Vercel Authentication covers every deployment except the custom domain. Previews send `X-Robots-Tag: noindex`. **Gap:** previews use the production Supabase keys (see below). |
| 3 | Server-side authorization | `lib/security/auth.ts`, RLS | Every API route checks the user; admin routes use `getAdminContext` (role read from the database). Denials are logged as `admin_denied`. The browser talks to Supabase directly, so RLS is the real gate. |
| 4 | Parameterized queries | Supabase client, `sanitizeSearchInput` | No SQL strings built from input. PostgREST `.or()` search text is escaped. RPCs take typed arguments. |
| 5 | Input validation, output encoding | `parseJsonBody` + zod, `escapeHtml` | All JSON routes validate with zod, including billing. React escapes output; emails use `escapeHtml`; redirects use `safeRelativePath`. |
| 6 | Secrets out of the frontend and Git | `lib/env.ts` | Startup refuses `NEXT_PUBLIC_*` secrets. Git history holds only the public anon key. |
| 7 | Uploads and storage | `lib/uploads.ts`, bucket limits | Every bucket has a size and type limit (00043 adds the last two and removes SVG from logos). Private files go through 60 to 300 second signed URLs. |
| 8 | Rate limits | `lib/security/rate-limit.ts` | AI, billing, account delete, webhooks, auth callback, unsubscribe. Sign-in is Google OAuth through Supabase (Supabase's own auth limits apply). Needs Upstash to be shared across instances. |
| 9 | Sessions, cookies, CORS, headers | `lib/supabase/cookie-options.ts`, `next.config.ts` | Session cookies are Secure + SameSite=Lax (not HttpOnly: the browser client reads them). Origin check on state-changing routes. Edge function CORS is an allowlist. CSP, HSTS, frame-ancestors none. |
| 10 | Production hardening and monitoring | `lib/security/audit.ts` | Security events go to logs as `[security] {...}` and to Sentry as `security:*` warnings. No debug flags or test accounts in code. |

### Still to do by hand

1. **Supabase SQL Editor:** run `supabase/migrations/20261210000043_security_guide_fixes.sql`.
2. **Supabase > Authentication > Providers > Email:** turn on leaked password protection (matters only if email sign-in is ever enabled).
3. **Vercel env vars, Preview target:** remove `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY` and `WEBHOOK_SECRET` from Preview (keep them on Production), or point Preview at a separate Supabase project. Previews are behind Vercel login, but anyone you invite to the team can reach production data through them today.
4. **Vercel env vars, Production:** add `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` (section 4), and `CRON_SECRET` (16+ characters) so the daily cron runs.
5. **Sentry alert:** create an alert on issues tagged `security_event` (for example more than 20 in an hour) that emails you.
6. **Razorpay (when payments go live):** set `RAZORPAY_WEBHOOK_SECRET` in Vercel and the same secret on the webhook in the Razorpay dashboard.
7. **Dependencies:** the AI SDK v5 line (`ai`, `@ai-sdk/google`) pulls in an old `undici` with advisories and has no v5 fix; plan the move to AI SDK v6 or later. Run `npm audit --omit=dev` monthly.
8. **Backups:** do the restore test in section 5 at least once.
