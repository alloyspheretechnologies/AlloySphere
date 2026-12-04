import 'server-only';
import { Resend } from 'resend';
import { escapeHtml, singleLine } from '@/lib/security/sanitize';

/**
 * Transactional email via Resend. Server-only: the API key never reaches the
 * browser. Without RESEND_API_KEY, sending is disabled (no fake key fallback).
 *
 * Every value interpolated into HTML is escaped, because titles, names and
 * message previews come from user-generated content. Links are only rendered
 * when they point at the configured site URL.
 */

const resendApiKey = process.env.RESEND_API_KEY?.trim();
const resend = resendApiKey ? new Resend(resendApiKey) : null;

// Replace with a verified domain
const FROM_EMAIL = 'AlloySphere <noreply@alloysphere.online>';

function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXT_PUBLIC_APP_URL || 'https://alloysphere.online').replace(/\/+$/, '');
}

/** Only allow links to our own site in emails. */
function safeActionUrl(url?: string): string | null {
  if (!url) return null;
  try {
    const target = new URL(url);
    const base = new URL(siteUrl());
    if (target.origin !== base.origin) return null;
    return target.toString();
  } catch {
    return null;
  }
}

function button(url: string | null, label: string, color = '#0ea5e9') {
  if (!url) return '';
  return `<a href="${escapeHtml(url)}" style="display: inline-block; padding: 12px 24px; background-color: ${color}; color: #fff; text-decoration: none; border-radius: 6px; font-weight: bold;">${escapeHtml(label)}</a>`;
}

async function send(kind: string, to: string, subject: string, html: string) {
  if (!resend) {
    console.warn(`[email] RESEND_API_KEY not configured; skipped ${kind} email.`);
    return { data: null, error: new Error('Email sending is not configured') };
  }
  try {
    const data = await resend.emails.send({ from: FROM_EMAIL, to, subject: singleLine(subject, 150), html });
    return { data, error: null };
  } catch (error) {
    console.error(`[email] Failed to send ${kind} email:`, error);
    return { data: null, error };
  }
}

export const emailService = {
  /**
   * Send a welcome email when a user completes onboarding
   */
  async sendWelcomeEmail(toEmail: string, name: string) {
    return send(
      'welcome',
      toEmail,
      'Welcome to AlloySphere!',
      `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #333;">
            <h2>Welcome to AlloySphere, ${escapeHtml(singleLine(name, 100))}!</h2>
            <p>We're thrilled to have you join our ecosystem of visionary founders, top-tier talent, and active investors.</p>
            <p>Next steps to get the most out of AlloySphere:</p>
            <ul>
              <li><strong>Complete your profile:</strong> A complete profile helps you stand out.</li>
              <li><strong>Discover startups:</strong> Find your next big opportunity or investment.</li>
              <li><strong>Build your network:</strong> Connect with peers and join conversations on the community feed.</li>
            </ul>
            <br/>
            <p>Ready to jump in?</p>
            ${button(`${siteUrl()}/home`, 'Go to Dashboard')}
            <br/><br/>
            <p>Best,<br/>The AlloySphere Team</p>
          </div>
        `,
    );
  },

  /**
   * Send an email notification
   */
  async sendNotificationEmail(toEmail: string, subject: string, message: string, actionUrl?: string, actionText?: string) {
    const url = safeActionUrl(actionUrl);
    const actionHtml = url && actionText ? `<br/><br/>${button(url, actionText)}` : '';
    return send(
      'notification',
      toEmail,
      subject,
      `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #333;">
            <h2>AlloySphere Notification</h2>
            <p>${escapeHtml(message)}</p>
            ${actionHtml}
            <br/><br/>
            <p style="font-size: 12px; color: #888;">You received this email because you are registered on AlloySphere. You can update your notification preferences in your Settings.</p>
          </div>
        `,
    );
  },

  /**
   * Send a connection request email
   */
  async sendConnectionEmail(toEmail: string, title: string, message: string, actionUrl: string) {
    return send(
      'connection',
      toEmail,
      'New Connection Request on AlloySphere',
      `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #333;">
            <div style="text-align: center; margin-bottom: 20px;">
              <h2 style="color: #0ea5e9;">${escapeHtml(title)}</h2>
            </div>
            <p>${escapeHtml(message)}</p>
            <p>Expand your network and collaborate with the best in the ecosystem.</p>
            <br/>
            <div style="text-align: center;">
              ${button(safeActionUrl(actionUrl), 'View Request')}
            </div>
          </div>
        `,
    );
  },

  /**
   * Send a direct message notification email
   */
  async sendMessageEmail(toEmail: string, senderName: string, messagePreview: string, actionUrl: string) {
    const name = singleLine(senderName, 80) || 'A user';
    return send(
      'message',
      toEmail,
      `New message from ${name}`,
      `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #333;">
            <p style="font-size: 16px;"><strong>${escapeHtml(name)}</strong> sent you a message on AlloySphere:</p>
            <blockquote style="border-left: 4px solid #0ea5e9; padding-left: 16px; color: #555; font-style: italic;">
              "${escapeHtml(String(messagePreview ?? '').slice(0, 500))}"
            </blockquote>
            <br/>
            ${button(safeActionUrl(actionUrl), 'Reply')}
          </div>
        `,
    );
  },

  /**
   * Send an application/opportunity email
   */
  async sendApplicationEmail(toEmail: string, title: string, message: string, actionUrl: string) {
    return send(
      'application',
      toEmail,
      'New Application Received!',
      `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #333;">
            <h2 style="color: #10b981;">${escapeHtml(title)}</h2>
            <p>${escapeHtml(message)}</p>
            <p>Review this candidate's profile and decide if they are the right fit for your team.</p>
            <br/>
            ${button(safeActionUrl(actionUrl), 'Review Application', '#10b981')}
          </div>
        `,
    );
  },
};
