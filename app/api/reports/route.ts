import { z } from 'zod';
import { COMPANY } from '@/lib/company';
import { renderEmail } from '@/lib/email/templates';
import { MAX_REPORT_DETAILS, REPORT_KINDS, REPORT_REASONS, reasonFor, type ReportReason } from '@/lib/reports/reasons';
import { findReportTarget } from '@/lib/reports/target';
import { getProfileContext } from '@/lib/security/auth';
import { handleRouteError, isSameOrigin, jsonError, parseJsonBody } from '@/lib/security/http';
import { RATE_LIMITS, rateLimit, tooManyRequests } from '@/lib/security/rate-limit';
import { sendEmail, siteUrl } from '@/lib/services/email.service';
import { createSupabaseAdminClient } from '@/lib/supabase/server';

const body = z.object({
  kind: z.enum(REPORT_KINDS),
  id: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i),
  reason: z.enum(REPORT_REASONS.map((r) => r.value) as [ReportReason, ...ReportReason[]]),
  details: z.string().trim().max(MAX_REPORT_DETAILS).optional(),
});

/**
 * Saves a report and emails it to the Grievance Officer. The Terms give time
 * limits that start with the report, so `alerted: false` tells the person to
 * email as well when that email could not be sent.
 */
export async function POST(req: Request) {
  if (!isSameOrigin(req)) return jsonError(403, 'Cross-site requests are not allowed.');
  try {
    const ctx = await getProfileContext();
    if (!ctx) return jsonError(401, 'Please sign in first.');
    const limit = await rateLimit(RATE_LIMITS.report, ctx.user.id);
    if (!limit.allowed) return tooManyRequests(limit);

    const input = await parseJsonBody(req, body, 16 * 1024);
    if (input.reason === 'other' && !input.details) return jsonError(400, 'Tell us what is wrong.');
    const target = await findReportTarget(ctx.supabase, input.kind, input.id);
    if (!target) return jsonError(404, 'This is no longer on AlloySphere.');

    const admin = await createSupabaseAdminClient();
    const { data: report, error } = await admin
      .from('reports')
      .insert({
        reporter_id: ctx.profile.id,
        kind: input.kind,
        target_id: input.id,
        target_name: target.name,
        excerpt: target.excerpt,
        reason: input.reason,
        details: input.details || null,
      })
      .select('id')
      .single();
    if (error) throw error;

    const reason = reasonFor(input.reason)!;
    const { html, text } = renderEmail({
      preheader: `${reason.label}: ${target.name}`,
      heading: target.name,
      paragraphs: [
        `Reason: ${reason.label}`,
        ...(input.details ? [`What they wrote: ${input.details}`] : []),
        `Reported by ${ctx.user.email || 'a member'}. Reply to this email to answer them.`,
        reason.urgent ? 'Act within 2 hours of this report.' : 'Acknowledge within 24 hours and resolve within 7 days.',
        `Report ${report.id}, ${input.kind} ${input.id}`,
      ],
      quote: target.excerpt ?? undefined,
      cta: { label: 'Open it on AlloySphere', url: `${siteUrl()}${target.path}` },
      reason: 'You are getting this email because reports on AlloySphere go to its Grievance Officer.',
      preferencesUrl: `${siteUrl()}/settings?section=notifications`,
    });
    const sent = await sendEmail({
      to: COMPANY.grievanceOfficer.email,
      replyTo: ctx.user.email,
      subject: `${reason.urgent ? 'Urgent report (2 hours)' : 'Report'}: ${target.name}`,
      html,
      text,
      tags: [{ name: 'category', value: 'report' }],
      idempotencyKey: `report:${report.id}`,
    });
    const alerted = !sent.error && !sent.skipped;
    if (alerted) await admin.from('reports').update({ emailed_at: new Date().toISOString() }).eq('id', report.id);
    else console.error(`[reports] report ${report.id} was saved but not emailed: ${sent.error ?? sent.skipped}`);
    return Response.json({ ok: true, alerted });
  } catch (err) {
    return handleRouteError('api/reports', err);
  }
}
