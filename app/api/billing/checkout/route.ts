/**
 * POST /api/billing/checkout
 *
 * Starts a Razorpay payment for the signed-in user.
 * Body: { planCode: PlanCode, referenceId?: string }
 *   - one-time plans (cohort_seat, job_boost) create a Razorpay Order
 *   - subscription plans (Founder Pro) create a Razorpay Subscription
 * The client then opens Razorpay Checkout and posts the result to
 * /api/billing/verify. The webhook is the source of truth for renewals.
 */
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { isSameOrigin } from '@/lib/security/http';
import { RATE_LIMITS, rateLimit, tooManyRequests } from '@/lib/security/rate-limit';
import { EARLY_FOUNDER_SEATS, FOUNDER_PRO_CODES, PLANS, isBillingEnabled, isPlanCode, type PlanCode } from '@/lib/billing/plans';
import { RazorpayConfigError, createOrder, createSubscription, getRazorpayKeyId } from '@/lib/billing/razorpay';
import { billingAdminClient, earlyFounderSeatsTaken, getBillingProfile } from '@/lib/billing/server';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const bodySchema = z
  .object({
    planCode: z.string().max(64),
    referenceId: z.string().regex(UUID_RE).optional(),
  })
  .strict();

function error(status: number, code: string, message: string) {
  return NextResponse.json({ error: { code, message } }, { status });
}

export async function POST(req: Request) {
  if (!isSameOrigin(req)) {
    return error(403, 'cross_site', 'Cross-site requests are not allowed.');
  }
  if (!isBillingEnabled()) {
    return error(403, 'billing_disabled', 'Paid plans are not open yet. Everything is free for now.');
  }

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success || !isPlanCode(parsed.data.planCode)) {
    return error(400, 'invalid_plan', 'Unknown plan.');
  }
  let planCode: PlanCode = parsed.data.planCode;
  const referenceId = parsed.data.referenceId;

  const profile = await getBillingProfile();
  if (!profile) return error(401, 'unauthenticated', 'Sign in to continue.');

  const limit = await rateLimit(RATE_LIMITS.billingCheckout, profile.userId);
  if (!limit.allowed) return tooManyRequests(limit);

  let plan = PLANS[planCode];
  if (!plan.purchasable || plan.kind === 'free') {
    return error(400, 'not_purchasable', 'This plan is not available yet.');
  }
  if (plan.audience !== profile.role) {
    return error(403, 'wrong_role', `This plan is for ${plan.audience}s.`);
  }

  const admin = billingAdminClient();

  try {
    if (plan.kind === 'subscription') {
      // One live Founder Pro subscription per founder.
      if (FOUNDER_PRO_CODES.includes(planCode)) {
        const { data: existing } = await admin
          .from('subscriptions')
          .select('id')
          .eq('profile_id', profile.profileId)
          .in('plan_code', FOUNDER_PRO_CODES)
          .in('status', ['active', 'authenticated', 'pending', 'halted'])
          .limit(1)
          .maybeSingle();
        if (existing) return error(409, 'already_subscribed', 'You already have Founder Pro.');

        // The first 100 founders get the locked early price on the monthly plan.
        if (planCode === 'founder_pro_monthly' && (await earlyFounderSeatsTaken(admin)) < EARLY_FOUNDER_SEATS) {
          planCode = 'founder_pro_early_monthly';
          plan = PLANS[planCode];
        }
        if (planCode === 'founder_pro_early_monthly' && (await earlyFounderSeatsTaken(admin)) >= EARLY_FOUNDER_SEATS) {
          return error(409, 'early_seats_gone', 'The early founder price is no longer available.');
        }
      }

      const razorpayPlanId = plan.razorpayPlanEnv ? process.env[plan.razorpayPlanEnv] : undefined;
      if (!razorpayPlanId) throw new RazorpayConfigError(`${plan.razorpayPlanEnv} is not set`);

      const sub = await createSubscription({
        planId: razorpayPlanId,
        totalCount: plan.interval === 'yearly' ? 10 : 120,
        notes: { profile_id: profile.profileId, plan_code: planCode },
      });

      const { error: insertError } = await admin.from('subscriptions').insert({
        profile_id: profile.profileId,
        plan_code: planCode,
        status: 'created',
        razorpay_subscription_id: sub.id,
      });
      if (insertError) throw new Error(insertError.message);

      return NextResponse.json({
        kind: 'subscription',
        keyId: getRazorpayKeyId(),
        subscriptionId: sub.id,
        planCode,
        amountPaise: plan.amountPaise,
        name: plan.name,
        prefill: { name: profile.name ?? undefined, email: profile.email ?? undefined },
      });
    }

    // One-time purchases
    if (planCode === 'job_boost') {
      if (!referenceId || !UUID_RE.test(referenceId)) {
        return error(400, 'missing_job', 'Choose which job to boost.');
      }
      const { data: opp } = await admin
        .from('opportunities')
        .select('id, startup:startups!opportunities_startup_id_fkey(owner_id)')
        .eq('id', referenceId)
        .maybeSingle();
      const startup = (opp?.startup ?? null) as { owner_id?: string } | { owner_id?: string }[] | null;
      const ownerId = Array.isArray(startup) ? startup[0]?.owner_id : startup?.owner_id;
      if (!opp || ownerId !== profile.profileId) {
        return error(403, 'not_your_job', 'You can only boost jobs at your own startup.');
      }
    }

    const order = await createOrder({
      amountPaise: plan.amountPaise,
      receipt: `${planCode}_${Date.now()}`.slice(0, 40),
      notes: { profile_id: profile.profileId, plan_code: planCode, reference_id: referenceId ?? '' },
    });

    const { error: insertError } = await admin.from('payments').insert({
      profile_id: profile.profileId,
      plan_code: planCode,
      reference_id: referenceId ?? null,
      razorpay_order_id: order.id,
      amount_paise: plan.amountPaise,
      status: 'created',
    });
    if (insertError) throw new Error(insertError.message);

    return NextResponse.json({
      kind: 'order',
      keyId: getRazorpayKeyId(),
      orderId: order.id,
      planCode,
      amountPaise: plan.amountPaise,
      name: plan.name,
      prefill: { name: profile.name ?? undefined, email: profile.email ?? undefined },
    });
  } catch (err) {
    if (err instanceof RazorpayConfigError) {
      console.error('[billing] config', err.message);
      return error(503, 'billing_not_configured', 'Payments are not set up yet. Please try again later.');
    }
    console.error('[billing] checkout failed', err);
    return error(502, 'checkout_failed', 'Could not start the payment. Please try again.');
  }
}
