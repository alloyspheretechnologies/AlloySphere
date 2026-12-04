/**
 * Branded HTML + plain-text email layout. Pure functions, no I/O.
 *
 * Table-based layout with inline styles, because Gmail, Outlook and Apple Mail
 * strip <style> blocks, flexbox and CSS variables unevenly. Every dynamic value
 * is escaped.
 */
import { COMPANY, formatRegisteredAddress } from '@/lib/company';
import { escapeHtml } from '@/lib/security/sanitize';
import { EMAIL_BRAND as B } from './brand';

export interface LayoutInput {
  preheader: string;
  heading: string;
  /** Optional line above the heading, e.g. "Hi Asha,". */
  greeting?: string;
  paragraphs: string[];
  quote?: string;
  cta?: { label: string; url: string } | null;
  /** Why the person got this email, shown in the footer. */
  reason: string;
  /** Link to manage email settings in the app. */
  preferencesUrl: string;
  /** One-click unsubscribe for this category (or all email). */
  unsubscribeUrl?: string | null;
  unsubscribeLabel?: string;
}

export interface RenderedEmail {
  html: string;
  text: string;
}

function paragraphHtml(text: string) {
  // Keep the author's line breaks without trusting their markup.
  return escapeHtml(text).replace(/\r?\n/g, '<br>');
}

export function renderEmail(input: LayoutInput): RenderedEmail {
  const address = formatRegisteredAddress();
  const footerLines = [
    escapeHtml(input.reason),
    `<a href="${escapeHtml(input.preferencesUrl)}" style="color:${B.muted};text-decoration:underline;">Email settings</a>` +
      (input.unsubscribeUrl
        ? ` &nbsp;·&nbsp; <a href="${escapeHtml(input.unsubscribeUrl)}" style="color:${B.muted};text-decoration:underline;">${escapeHtml(input.unsubscribeLabel ?? 'Unsubscribe')}</a>`
        : ''),
    escapeHtml(COMPANY.legalName) + (address ? `, ${escapeHtml(address)}` : `, ${escapeHtml(COMPANY.country)}`),
  ];

  const ctaHtml = input.cta
    ? `<tr><td style="padding:8px 0 4px 0;">
         <a href="${escapeHtml(input.cta.url)}" style="display:inline-block;background:${B.sunshine};color:${B.graphite};font-weight:700;font-size:15px;line-height:20px;text-decoration:none;padding:12px 22px;border-radius:8px;">${escapeHtml(input.cta.label)}</a>
       </td></tr>`
    : '';

  const quoteHtml = input.quote
    ? `<tr><td style="padding:4px 0 16px 0;">
         <div style="border-left:4px solid ${B.sunshine};background:${B.cloud};padding:12px 16px;border-radius:0 8px 8px 0;color:${B.text};font-size:15px;line-height:22px;">${paragraphHtml(input.quote)}</div>
       </td></tr>`
    : '';

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${escapeHtml(input.heading)}</title>
</head>
<body style="margin:0;padding:0;background:${B.cloud};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${escapeHtml(input.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${B.cloud};">
  <tr><td align="center" style="padding:24px 12px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;font-family:${B.fontStack};">
      <tr><td style="background:${B.graphite};border-radius:12px 12px 0 0;padding:18px 24px;">
        <span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${B.sunshine};margin-right:8px;vertical-align:middle;"></span>
        <span style="color:#FFFFFF;font-size:17px;font-weight:700;letter-spacing:0.2px;vertical-align:middle;">${escapeHtml(COMPANY.brandName)}</span>
      </td></tr>
      <tr><td style="background:#FFFFFF;border:1px solid ${B.cloudBorder};border-top:0;border-radius:0 0 12px 12px;padding:28px 24px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
          ${input.greeting ? `<tr><td style="color:${B.muted};font-size:15px;line-height:22px;padding-bottom:6px;">${escapeHtml(input.greeting)}</td></tr>` : ''}
          <tr><td style="color:${B.graphite};font-size:22px;line-height:30px;font-weight:700;padding-bottom:14px;">${escapeHtml(input.heading)}</td></tr>
          ${quoteHtml}
          ${input.paragraphs
            .map(
              (p) =>
                `<tr><td style="color:${B.text};font-size:15px;line-height:23px;padding-bottom:14px;">${paragraphHtml(p)}</td></tr>`,
            )
            .join('\n          ')}
          ${ctaHtml}
        </table>
      </td></tr>
      <tr><td style="padding:18px 8px 0 8px;color:${B.muted};font-size:12px;line-height:18px;text-align:center;">
        ${footerLines.join('<br>')}
      </td></tr>
    </table>
  </td></tr>
</table>
</body>
</html>`;

  const text = [
    input.greeting,
    input.heading,
    '',
    input.quote ? `"${input.quote}"\n` : null,
    ...input.paragraphs.flatMap((p) => [p, '']),
    input.cta ? `${input.cta.label}: ${input.cta.url}\n` : null,
    '--',
    input.reason,
    `Email settings: ${input.preferencesUrl}`,
    input.unsubscribeUrl ? `${input.unsubscribeLabel ?? 'Unsubscribe'}: ${input.unsubscribeUrl}` : null,
    COMPANY.legalName,
  ]
    .filter((line) => line !== null && line !== undefined)
    .join('\n');

  return { html, text };
}
