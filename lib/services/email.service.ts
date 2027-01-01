import 'server-only';
import { Resend } from 'resend';
import { COMPANY } from '@/lib/company';
import { singleLine } from '@/lib/security/sanitize';
import { CATEGORY_LABELS, type EmailCategoryOrAccount, type EmailPlan } from '@/lib/email/catalog';
import { renderEmail } from '@/lib/email/templates';

/**
 * Transactional and product-update email via Resend. Server-only: the API key
 * never reaches the browser. Without RESEND_API_KEY, sending is disabled and
 * every call reports `skipped` (no fake key fallback).
 *
 * Every email carries a plain-text part, an "Email settings" link and, for
 * anything the person can switch off, RFC 8058 one-click unsubscribe headers
 * (required by Gmail and Yahoo for bulk senders, and good for deliverability).
 */

const DEFAULT_FROM = 'AlloySphere <notifications@alloysphere.online>';

let client: Resend | null | undefined;
function resend(): Resend | null {
  if (client === undefined) {
    const key = process.env.RESEND_API_KEY?.trim();
    client = key ? new Resend(key) : null;
  }
  return client;
}

/** Test hook: forget the cached client so env changes take effect. */
export function __resetEmailClient() {
  client = undefined;
}

export function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXT_PUBLIC_APP_URL || 'https://alloysphere.online').replace(/\/+$/, '');
}

function fromAddress() {
  return process.env.EMAIL_FROM?.trim() || DEFAULT_FROM;
}

export function emailLinks(token: string | null, category: EmailCategoryOrAccount) {
  const site = siteUrl();
  const preferencesUrl = `${site}/settings?section=notifications`;
  if (!token) return { preferencesUrl, unsubscribeUrl: null, oneClickUrl: null };
  // Account emails can only be stopped with the master switch.
  const c = category === 'account' ? 'all' : category;
  const qs = `token=${encodeURIComponent(token)}&c=${encodeURIComponent(c)}`;
  return {
    preferencesUrl,
    unsubscribeUrl: `${site}/unsubscribe?${qs}`,
    oneClickUrl: `${site}/api/email/unsubscribe?${qs}`,
  };
}

export interface SendResult {
  id: string | null;
  error: string | null;
  skipped?: 'not_configured';
}

export interface OutgoingEmail {
  to: string;
  subject: string;
  html: string;
  text: string;
  oneClickUrl?: string | null;
  /** Who a reply goes to. The support address when left out. */
  replyTo?: string;
  tags?: { name: string; value: string }[];
  idempotencyKey?: string;
}

function headersFor(email: OutgoingEmail): Record<string, string> | undefined {
  if (!email.oneClickUrl) return undefined;
  return {
    'List-Unsubscribe': `<${email.oneClickUrl}>, <mailto:${COMPANY.supportEmail}?subject=unsubscribe>`,
    'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
  };
}

// Resend tag values allow only ASCII letters, numbers, underscores and dashes.
const tagValue = (v: string) => v.replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 256);

function payload(email: OutgoingEmail) {
  return {
    from: fromAddress(),
    to: email.to,
    // lib/company.ts is the one place for the address people can really write to.
    replyTo: email.replyTo || COMPANY.supportEmail,
    subject: singleLine(email.subject, 150),
    html: email.html,
    text: email.text,
    headers: headersFor(email),
    tags: email.tags?.map((t) => ({ name: tagValue(t.name), value: tagValue(t.value) })),
  };
}

export async function sendEmail(email: OutgoingEmail): Promise<SendResult> {
  const r = resend();
  if (!r) {
    console.warn('[email] RESEND_API_KEY not configured; email skipped.');
    return { id: null, error: null, skipped: 'not_configured' };
  }
  try {
    const { data, error } = await r.emails.send(
      payload(email),
      email.idempotencyKey ? { idempotencyKey: email.idempotencyKey.slice(0, 256) } : undefined,
    );
    if (error) return { id: null, error: `${error.name}: ${error.message}` };
    return { id: data?.id ?? null, error: null };
  } catch (err) {
    console.error('[email] send failed:', err);
    return { id: null, error: err instanceof Error ? err.message : 'send failed' };
  }
}

/** Send up to 100 emails in one Resend call. Returns one result per input, in order. */
export async function sendEmailBatch(emails: OutgoingEmail[]): Promise<SendResult[]> {
  const r = resend();
  if (!r) return emails.map(() => ({ id: null, error: null, skipped: 'not_configured' as const }));
  const results: SendResult[] = [];
  for (let i = 0; i < emails.length; i += 100) {
    const chunk = emails.slice(i, i + 100);
    try {
      const { data, error } = await r.batch.send(chunk.map(payload));
      if (error) {
        results.push(...chunk.map(() => ({ id: null, error: `${error.name}: ${error.message}` })));
        continue;
      }
      const ids = data?.data ?? [];
      results.push(...chunk.map((_, j) => ({ id: ids[j]?.id ?? null, error: null })));
    } catch (err) {
      const message = err instanceof Error ? err.message : 'batch send failed';
      results.push(...chunk.map(() => ({ id: null, error: message })));
    }
  }
  return results;
}

export interface Recipient {
  email: string;
  name: string | null;
  unsubscribeToken: string | null;
}

function firstName(name: string | null) {
  const first = singleLine(name ?? '', 60).split(' ')[0];
  return first ? `Hi ${first},` : undefined;
}

function reasonFor(category: EmailCategoryOrAccount) {
  if (category === 'account') return 'You are getting this email because you created an AlloySphere account.';
  return `You are getting this email because "${CATEGORY_LABELS[category].label}" emails are on in your AlloySphere settings.`;
}

/** Build (but do not send) the email for a planned notification. */
export function composeNotificationEmail(recipient: Recipient, plan: EmailPlan): OutgoingEmail {
  const links = emailLinks(recipient.unsubscribeToken, plan.category);
  const { html, text } = renderEmail({
    preheader: plan.preheader,
    greeting: firstName(recipient.name),
    heading: plan.heading,
    paragraphs: plan.paragraphs,
    quote: plan.quote,
    cta: { label: plan.ctaLabel, url: `${siteUrl()}${plan.ctaPath}` },
    reason: reasonFor(plan.category),
    preferencesUrl: links.preferencesUrl,
    unsubscribeUrl: links.unsubscribeUrl,
    unsubscribeLabel: plan.category === 'account' ? 'Turn off all emails' : 'Unsubscribe from these emails',
  });
  return {
    to: recipient.email,
    subject: plan.subject,
    html,
    text,
    oneClickUrl: links.oneClickUrl,
    tags: [{ name: 'category', value: plan.category }],
    idempotencyKey: plan.dedupeKey,
  };
}

export interface ProductUpdate {
  subject: string;
  heading: string;
  body: string;
  ctaLabel?: string;
  ctaPath?: string;
}

export function composeProductUpdateEmail(recipient: Recipient, update: ProductUpdate, idempotencyKey?: string): OutgoingEmail {
  const links = emailLinks(recipient.unsubscribeToken, 'product_updates');
  const paragraphs = update.body
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
  const { html, text } = renderEmail({
    preheader: singleLine(paragraphs[0] ?? update.heading, 140),
    greeting: firstName(recipient.name),
    heading: update.heading,
    paragraphs,
    cta: update.ctaLabel && update.ctaPath ? { label: update.ctaLabel, url: `${siteUrl()}${update.ctaPath}` } : null,
    reason: reasonFor('product_updates'),
    preferencesUrl: links.preferencesUrl,
    unsubscribeUrl: links.unsubscribeUrl,
    unsubscribeLabel: 'Unsubscribe from product updates',
  });
  return {
    to: recipient.email,
    subject: update.subject,
    html,
    text,
    oneClickUrl: links.oneClickUrl,
    tags: [{ name: 'category', value: 'product_updates' }],
    idempotencyKey,
  };
}
