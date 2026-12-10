/**
 * POST /api/billing/verify
 *
 * Called by the browser after Razorpay Checkout succeeds. Checks the
 * signature so the user sees their purchase straight away; the webhook
 * applies the same update, so whichever arrives first wins (both are
 * idempotent).
 *
 * Body (order):        { razorpay_order_id, razorpay_payment_id, razorpay_signature }
 * Body (subscription): { razorpay_subscription_id, razorpay_payment_id, razorpay_signature }
 */
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { isSameOrigin } from '@/lib/security/http';
import { RATE_LIMITS, rateLimit, tooManyRequests } from '@/lib/security/rate-limit';
import { verifyOrderSignature, verifySubscriptionSignature } from '@/lib/billing/razorpay';
import { billingAdminClient, getBillingProfile, markOrderPaid, syncSubscription } from '@/lib/billing/server';

// Razorpay ids look like "order_Abc123", signatures are hex HMACs.
const rzpId = (prefix: string) => z.string().trim().max(64).regex(new RegExp(`^${prefix}_[A-Za-z0-9]+$`));
const bodySchema = z
  .object({
    razorpay_order_id: rzpId('order').optional(),
    razorpay_subscription_id: rzpId('sub').optional(),
    razorpay_payment_id: rzpId('pay'),
    razorpay_signature: z.string().trim().max(128).regex(/^[0-9a-f]+$/i),
  })
  // Checkout can add display-only fields; they are dropped, never used.
  .strip();

export async function POST(req: Request) {
  if (!isSameOrigin(req)) {
    return NextResponse.json({ error: 'Cross-site requests are not allowed.' }, { status: 403 });
  }
  const profile = await getBillingProfile();
  if (!profile) return NextResponse.json({ error: 'Sign in to continue.' }, { status: 401 });

  const limit = await rateLimit(RATE_LIMITS.billingVerify, profile.userId);
  if (!limit.allowed) return tooManyRequests(limit);

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Missing payment details.' }, { status: 400 });
  }
  const body = parsed.data;
  const paymentId = body.razorpay_payment_id;
  const signature = body.razorpay_signature;

  const admin = billingAdminClient();

  try {
    if (body.razorpay_order_id) {
      const orderId = body.razorpay_order_id;
      if (!verifyOrderSignature(orderId, paymentId, signature)) {
        return NextResponse.json({ error: 'Payment could not be verified.' }, { status: 400 });
      }
      const { data: payment } = await admin
        .from('payments')
        .select('profile_id')
        .eq('razorpay_order_id', orderId)
        .maybeSingle();
      if (!payment || payment.profile_id !== profile.profileId) {
        return NextResponse.json({ error: 'Payment not found.' }, { status: 404 });
      }
      await markOrderPaid(orderId, paymentId);
      return NextResponse.json({ ok: true });
    }

    if (body.razorpay_subscription_id) {
      const subscriptionId = body.razorpay_subscription_id;
      if (!verifySubscriptionSignature(subscriptionId, paymentId, signature)) {
        return NextResponse.json({ error: 'Payment could not be verified.' }, { status: 400 });
      }
      const { data: sub } = await admin
        .from('subscriptions')
        .select('profile_id, status')
        .eq('razorpay_subscription_id', subscriptionId)
        .maybeSingle();
      if (!sub || sub.profile_id !== profile.profileId) {
        return NextResponse.json({ error: 'Subscription not found.' }, { status: 404 });
      }
      // The mandate is authorised; the webhook moves it to active with the
      // period end and sends the receipt.
      if (sub.status === 'created') {
        await syncSubscription({ razorpaySubscriptionId: subscriptionId, status: 'authenticated' });
      }
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: 'Missing order or subscription id.' }, { status: 400 });
  } catch (err) {
    console.error('[billing] verify failed', err);
    return NextResponse.json({ error: 'Could not confirm the payment. If money left your account, it will be confirmed shortly.' }, { status: 500 });
  }
}
