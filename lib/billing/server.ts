import 'server-only';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { emailLinks, sendEmail, siteUrl } from '@/lib/services/email.service';
import { renderEmail } from '@/lib/email/templates';
import { singleLine } from '@/lib/security/sanitize';
import { logSecurityEvent } from '@/lib/security/audit';
import { FREE_FOUNDER_LIMITS, PLANS, formatInr, isPlanCode, type PlanCode } from './plans';

/**
 * Service-role client without user cookies, so it always bypasses RLS.
 * Only use it after the caller has been authenticated or a signature checked.
 */
export function billingAdminClient(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) throw new Error('Supabase service role is not configured');
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export interface BillingProfile {
  profileId: string;
  userId: string;
  role: string | null;
  name: string | null;
  email: string | null;
}

/** The signed-in user's profile, or null when signed out. */
export async function getBillingProfile(): Promise<BillingProfile | null> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, role, name')
    .eq('user_id', user.id)
    .maybeSingle();
  if (!profile) return null;

  return {
    profileId: profile.id as string,
    userId: user.id,
    role: (profile.role as string | null) ?? null,
    name: (profile.name as string | null) ?? null,
    email: user.email ?? null,
  };
}

/** Count of founders holding the early-price plan, for the first-100 offer. */
export async function earlyFounderSeatsTaken(admin = billingAdminClient()): Promise<number> {
  const { count } = await admin
    .from('subscriptions')
    .select('id', { count: 'exact', head: true })
    .eq('plan_code', 'founder_pro_early_monthly')
    .in('status', ['active', 'authenticated', 'pending', 'halted']);
  return count ?? 0;
}

/**
 * Counts one AI assist for a profile and says whether it is allowed.
 * Always allowed while limits are off or for Founder Pro members.
 * Fails open if the billing tables are missing, so AI never breaks on deploy
 * before the migration runs.
 */
export async function consumeAiAssist(profileId: string): Promise<boolean> {
  try {
    const { data, error } = await billingAdminClient().rpc('consume_usage', {
      p_profile_id: profileId,
      p_metric: 'ai_assist',
      p_limit: FREE_FOUNDER_LIMITS.aiAssistsPerMonth,
    });
    if (error) {
      console.error('[billing] consume_usage failed', error.message);
      return true;
    }
    return data !== false;
  } catch (err) {
    console.error('[billing] consume_usage threw', err);
    return true;
  }
}

async function sendReceipt(admin: SupabaseClient, profileId: string, planCode: PlanCode, amountPaise: number) {
  const { data: profile } = await admin.from('profiles').select('user_id, name').eq('id', profileId).maybeSingle();
  if (!profile?.user_id) return;
  const { data: userData } = await admin.auth.admin.getUserById(profile.user_id as string);
  const email = userData?.user?.email;
  if (!email) return;

  const plan = PLANS[planCode];
  const firstName = singleLine((profile.name as string | null) ?? '', 60).split(' ')[0];
  // A receipt is transactional: it goes out whatever the person's email
  // preferences are, so it carries no unsubscribe link.
  const { html, text } = renderEmail({
    preheader: `We received ${formatInr(amountPaise)} for ${plan.name}.`,
    greeting: firstName ? `Hi ${firstName},` : undefined,
    heading: `Payment received: ${plan.name}`,
    paragraphs: [
      `We received your payment of ${formatInr(amountPaise)} for ${plan.name}. Thank you for supporting AlloySphere.`,
      'Keep this email as your receipt.',
    ],
    cta: { label: 'View your plan', url: `${siteUrl()}/settings` },
    reason: 'You are getting this email because you made a payment on AlloySphere.',
    preferencesUrl: emailLinks(null, 'account').preferencesUrl,
  });
  await sendEmail({
    to: email,
    subject: `Payment received: ${plan.name}`,
    html,
    text,
    tags: [{ name: 'category', value: 'billing' }],
  });
}

/**
 * Marks a one-time payment as paid and applies what it bought.
 * Idempotent: calling it again for a paid order does nothing.
 */
export async function markOrderPaid(
  orderId: string,
  paymentId: string,
  expected?: { amountPaise?: number | null; currency?: string | null },
): Promise<{ ok: boolean; alreadyPaid?: boolean; mismatch?: boolean }> {
  const admin = billingAdminClient();

  // When the caller knows what was actually paid (the webhook does), it must
  // match the order we created: same amount, in rupees. Anything else is
  // logged and never grants access.
  if (expected) {
    const { data: order, error: readError } = await admin
      .from('payments')
      .select('amount_paise')
      .eq('razorpay_order_id', orderId)
      .maybeSingle();
    if (readError) throw new Error(`Could not read payment: ${readError.message}`);
    if (!order) return { ok: false };
    const amountOk = expected.amountPaise == null || Number(expected.amountPaise) === Number(order.amount_paise);
    const currencyOk = expected.currency == null || expected.currency.toUpperCase() === 'INR';
    if (!amountOk || !currencyOk) {
      logSecurityEvent('payment_mismatch', {
        order_id: orderId,
        payment_id: paymentId,
        expected_paise: order.amount_paise as number,
        paid_paise: expected.amountPaise ?? null,
        currency: expected.currency ?? null,
      });
      return { ok: false, mismatch: true };
    }
  }
  const { data: updated, error } = await admin
    .from('payments')
    .update({ status: 'paid', razorpay_payment_id: paymentId, paid_at: new Date().toISOString() })
    .eq('razorpay_order_id', orderId)
    .neq('status', 'paid')
    .select('id, profile_id, plan_code, reference_id, amount_paise')
    .maybeSingle();

  if (error) throw new Error(`Could not mark payment paid: ${error.message}`);
  if (!updated) return { ok: true, alreadyPaid: true };

  if (updated.plan_code === 'job_boost' && updated.reference_id) {
    const { data: opp } = await admin
      .from('opportunities')
      .select('boosted_until')
      .eq('id', updated.reference_id)
      .maybeSingle();
    const now = Date.now();
    const current = opp?.boosted_until ? new Date(opp.boosted_until as string).getTime() : 0;
    const start = Math.max(now, current);
    const days = PLANS.job_boost.durationDays ?? 30;
    await admin
      .from('opportunities')
      .update({ boosted_until: new Date(start + days * 86_400_000).toISOString() })
      .eq('id', updated.reference_id);
  }

  if (isPlanCode(updated.plan_code)) {
    try {
      await sendReceipt(admin, updated.profile_id as string, updated.plan_code, updated.amount_paise as number);
      await admin.from('payments').update({ receipt_sent: true }).eq('id', updated.id);
    } catch (err) {
      console.error('[billing] receipt email failed', err);
    }
  }
  return { ok: true };
}

/** Updates a subscription from Razorpay's view of it. */
export async function syncSubscription(input: {
  razorpaySubscriptionId: string;
  status: string;
  currentEnd?: number | null;
  paymentAmountPaise?: number;
}): Promise<void> {
  const admin = billingAdminClient();
  const { data: row } = await admin
    .from('subscriptions')
    .select('id, profile_id, plan_code, status')
    .eq('razorpay_subscription_id', input.razorpaySubscriptionId)
    .maybeSingle();
  if (!row) return;

  await admin
    .from('subscriptions')
    .update({
      status: input.status,
      current_period_end: input.currentEnd ? new Date(input.currentEnd * 1000).toISOString() : null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', row.id);

  if (input.status === 'active' && input.paymentAmountPaise && isPlanCode(row.plan_code)) {
    // One receipt per charge (first activation and each renewal).
    try {
      await sendReceipt(admin, row.profile_id as string, row.plan_code, input.paymentAmountPaise);
    } catch (err) {
      console.error('[billing] receipt email failed', err);
    }
  }
}
