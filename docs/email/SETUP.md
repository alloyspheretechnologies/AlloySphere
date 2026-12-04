# Email notifications: setup

AlloySphere emails people when something happens that needs them, using
[Resend](https://resend.com). Nothing is sent until the steps below are done;
the site works normally without them.

## What gets emailed

| Event (in-app notification type) | Who gets it | Setting that controls it |
| --- | --- | --- |
| `welcome` (finished onboarding) | the new user | master switch only |
| `message` | other people in the conversation (at most one email per conversation per 15 minutes) | Direct messages |
| `application_received` | founder who owns the role | Applications |
| `application_accepted`, `application_rejected` | applicant | Applications |
| `pitch_request_received` | founder | Pitch requests |
| `pitch_request_responded` | investor | Pitch requests |
| `connection_request`, `investor_interest` | recipient / startup owner | Network activity |
| `startup_liked`, `startup_followed` (at most one email per startup per day) | startup owner | Network activity |
| `task_assigned`, `task_updated`, `member_*`, `workspace_update` | workspace member | Workspace |
| Product updates sent from **Admin > Product update email** | everyone opted in | Product updates |

People change these in **Settings > Notifications**, and every email has a
one-click unsubscribe link (RFC 8058 `List-Unsubscribe` headers, which Gmail
and Yahoo require). Unconfirmed email addresses are never emailed.

How it flows: a database trigger inserts a row into `public.notifications` →
a Supabase Database Webhook POSTs it to `/api/webhooks/notifications` → the
route checks the person's settings, claims a de-duplication key in
`public.email_log` (so the same event is never emailed twice), and sends.

## One-time setup

### 1. Verify the sending domain in Resend
1. Create a Resend account and go to **Domains > Add domain**. Use a
   subdomain so marketing mail and app mail never share a reputation, e.g.
   `alloysphere.online` (simplest) or `mail.alloysphere.online`.
2. Resend shows DNS records. Add them at your DNS provider for
   alloysphere.online exactly as shown:
   - **MX** on `send` (or `send.mail`) → `feedback-smtp.<region>.amazonses.com`, priority 10
   - **TXT (SPF)** on `send` → `v=spf1 include:amazonses.com ~all`
   - **TXT (DKIM)** on `resend._domainkey` → the long `p=...` key
3. Add a **DMARC** record if you do not have one (Gmail and Yahoo require it):
   - **TXT** on `_dmarc` → `v=DMARC1; p=none; rua=mailto:support@alloysphere.online`
4. Click **Verify** in Resend. It can take a few minutes to a few hours.

If you used a subdomain, set `EMAIL_FROM` to match it, e.g.
`AlloySphere <notifications@mail.alloysphere.online>`.

### 2. Environment variables (Vercel > Project > Settings > Environment Variables, Production)

| Name | Value |
| --- | --- |
| `RESEND_API_KEY` | Resend > API Keys > Create, permission **Sending access**, domain alloysphere.online |
| `EMAIL_FROM` | `AlloySphere <notifications@alloysphere.online>` |
| `EMAIL_REPLY_TO` | `support@alloysphere.online` |
| `WEBHOOK_SECRET` | output of `openssl rand -base64 32` (also used in step 4) |
| `NEXT_PUBLIC_SITE_URL` | `https://alloysphere.online` (links in emails use it) |
| `SUPABASE_SERVICE_ROLE_KEY` | already needed by the app |

Redeploy after adding them.

### 3. Run the database migration
Run `supabase/migrations/20261204000038_email_notifications.sql` once in the
Supabase SQL Editor (after a backup, as in `docs/security/RUNBOOK.md`). It is
safe to re-run. It needs the security-hardening migration (00034) first.

### 4. Connect the database to the site
Run `supabase/migrations/20261204000039_email_webhook.sql` in the SQL Editor,
then store the secret in Vault (same value as `WEBHOOK_SECRET` in Vercel):

```sql
select vault.create_secret('<WEBHOOK_SECRET>', 'email_webhook_secret');
```

The trigger POSTs every new notification to
`https://alloysphere.online/api/webhooks/notifications` with
`Authorization: Bearer <secret>`. Without the Vault secret it does nothing.
Delivery attempts are visible in `net._http_response`.

### 5. Test
1. Sign in as an admin, open **Admin > Product update email**, fill it in and
   press **Send test to me**. You should get the email within a minute.
2. From a second account, like or follow a startup you own; the owner should
   get an email. Check **Resend > Emails** for delivery and
   `select * from email_log order by created_at desc limit 20;` for the log.
3. Click **Unsubscribe** in an email footer and confirm the switch turned off
   in Settings > Notifications.

## Operating notes
- Resend free tier: 3,000 emails a month, 100 a day. Upgrade before a launch
  or a large product update.
- `email_log` rows with `status = 'failed'` show the provider error. A failed
  send releases its key so a retry can go through.
- To add a new email: add the notification type to the enum, create the
  notification in a trigger or service, and add a rule in `lib/email/catalog.ts`.
- Emails only link to pages listed in `KNOWN_ROUTE_SEGMENTS` in
  `lib/email/catalog.ts`; anything else falls back to the type's default page.
  Add a segment there when a new page ships. Message emails link to
  `/messages/<conversation>`, which needs the inbox from PR #10.
