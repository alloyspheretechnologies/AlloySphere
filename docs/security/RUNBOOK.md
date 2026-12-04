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
