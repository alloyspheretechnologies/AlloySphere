# Supabase Production Setup

AlloySphere runs in production at **https://alloysphere.online** (apex, no `www`). This guide covers the Supabase side of the launch. The full launch checklist (DNS, Vercel, Google, Search Console) lives in the project's launch doc; this file is the repo copy of the Supabase steps.

## 1. Project and keys
1. In the [Supabase Dashboard](https://supabase.com/dashboard), open the production project (or create one, choosing a region close to your users, such as Mumbai `ap-south-1`).
2. Go to **Project Settings → API** and copy the project URL, the anon key and the service_role key into Vercel as `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` (see `ENVIRONMENT_VARIABLES.md`).
3. If you use a different project than the one in `next.config.ts` (`images.remotePatterns`), update that hostname too.

## 2. Apply database migrations
```bash
npx supabase link --project-ref <your-project-ref>
npx supabase db push
```
This applies every file in `supabase/migrations/` in order. Never run `supabase/seed.sql` against production.

This is for a **new** Supabase project. The current live project's migration history is out of step with these files, so `db push` would try to replay old migrations and fail. For it, apply each new migration file through **SQL Editor** after a backup, as described in `docs/security/RUNBOOK.md`.

## 3. Storage buckets
The migrations create these buckets. Check they exist under **Storage**:
`avatars`, `attachments`, `documents`, `startup-logos`, `startup-covers`, `profile_documents`, `startup_documents`, `conference_files`.

## 4. Edge functions
```bash
npx supabase functions deploy
```
Deploys `audit-log`, `create-profile`, `create-startup`, `handle-application`, `invite-member` and `send-notification`. They use `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`, which Supabase injects automatically.

## 5. Notification webhook
If you send notification emails, create a **Database Webhook** on `INSERT` into `public.notifications`:
- URL: `https://alloysphere.online/api/webhooks/notifications`
- Method: `POST`
- Header: `Authorization: Bearer <WEBHOOK_SECRET>` (the same value as in Vercel)

## 6. Authentication
Sign-in is Google only.
1. **Authentication → Sign In / Providers → Google**: enable it and paste the Client ID and Secret (see `GOOGLE_AUTH_SETUP.md`).
2. **Authentication → URL Configuration**:
   - **Site URL**: `https://alloysphere.online`
   - **Redirect URLs**:
     - `https://alloysphere.online/auth/callback`
     - `https://alloysphere.online/**`
     - `https://www.alloysphere.online/**`
     - `https://*-<your-vercel-team>.vercel.app/**` (Vercel preview deployments)
     - `http://localhost:3000/**` (local development)
3. **Authentication → Emails → SMTP Settings**: replace the built-in sender (rate limited, not for production) with Resend SMTP: host `smtp.resend.com`, port `465`, user `resend`, password = your Resend API key, sender `noreply@alloysphere.online`. The domain must be verified in Resend first.

## 7. Before launch
- Run **Advisors → Security** and **Advisors → Performance** and fix anything flagged, especially tables without RLS.
- Confirm the plan: the free tier pauses inactive projects and has no daily backups. Use Pro before real users sign up.

## Verification checklist
- [ ] All migrations applied (`npx supabase migration list` shows remote = local).
- [ ] Storage buckets listed above exist.
- [ ] Edge functions deployed.
- [ ] Google provider enabled; Site URL and Redirect URLs set for alloysphere.online.
- [ ] Custom SMTP (Resend) configured.
- [ ] Security Advisor shows no RLS errors.
