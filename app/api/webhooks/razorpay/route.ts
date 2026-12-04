/**
 * POST /api/webhooks/razorpay
 *
 * Razorpay webhook. Set this URL in the Razorpay dashboard with the secret in
 * RAZORPAY_WEBHOOK_SECRET and these events: payment.captured, order.paid,
 * subscription.activated, subscription.charged, subscription.pending,
 * subscription.halted, subscription.cancelled, subscription.completed.
 */
import { NextResponse } from 'next/server';
import { verifyWebhookSignature } from '@/lib/billing/razorpay';
import { markOrderPaid, syncSubscription } from '@/lib/billing/server';

interface WebhookPayload {
  event?: string;
  payload?: {
    payment?: { entity?: { id?: string; order_id?: string | null; amount?: number } };
    order?: { entity?: { id?: string } };
    subscription?: { entity?: { id?: string; status?: string; current_end?: number | null } };
  };
}

const SUBSCRIPTION_STATUS: Record<string, string> = {
  'subscription.authenticated': 'authenticated',
  'subscription.activated': 'active',
  'subscription.charged': 'active',
  'subscription.pending': 'pending',
  'subscription.halted': 'halted',
  'subscription.paused': 'paused',
  'subscription.resumed': 'active',
  'subscription.cancelled': 'cancelled',
  'subscription.completed': 'completed',
};

export async function POST(req: Request) {
  const raw = await req.text();
  if (!verifyWebhookSignature(raw, req.headers.get('x-razorpay-signature'))) {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
  }

  let body: WebhookPayload;
  try {
    body = JSON.parse(raw) as WebhookPayload;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const event = body.event ?? '';
  const payment = body.payload?.payment?.entity;

  try {
    if (event === 'payment.captured' || event === 'order.paid') {
      const orderId = payment?.order_id ?? body.payload?.order?.entity?.id;
      if (orderId && payment?.id) await markOrderPaid(orderId, payment.id);
    } else if (event in SUBSCRIPTION_STATUS) {
      const sub = body.payload?.subscription?.entity;
      if (sub?.id) {
        await syncSubscription({
          razorpaySubscriptionId: sub.id,
          status: SUBSCRIPTION_STATUS[event],
          currentEnd: sub.current_end ?? null,
          // Receipt only for a real charge.
          paymentAmountPaise: event === 'subscription.charged' ? payment?.amount : undefined,
        });
      }
    }
  } catch (err) {
    console.error('[billing] webhook failed', event, err);
    // 500 makes Razorpay retry.
    return NextResponse.json({ error: 'Processing failed' }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
