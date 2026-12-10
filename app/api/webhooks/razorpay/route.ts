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
import { billingAdminClient, markOrderPaid, syncSubscription } from '@/lib/billing/server';
import { logSecurityEvent } from '@/lib/security/audit';
import { getClientIp } from '@/lib/security/http';

/** Webhook bodies are small; refuse anything larger before hashing it. */
const MAX_BODY_BYTES = 256 * 1024;

interface WebhookPayload {
  event?: string;
  payload?: {
    payment?: { entity?: { id?: string; order_id?: string | null; amount?: number; currency?: string } };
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

/**
 * Records a webhook event id so a retried or replayed delivery is applied
 * once. Returns 'new', 'duplicate', or 'untracked' (no event id, or the
 * table is not there yet: processing still runs, and every handler below is
 * idempotent on its own).
 */
async function claimEvent(eventId: string | null, event: string): Promise<'new' | 'duplicate' | 'untracked'> {
  if (!eventId) return 'untracked';
  const { error } = await billingAdminClient()
    .from('billing_webhook_events')
    .insert({ event_id: eventId.slice(0, 100), event: event.slice(0, 100) });
  if (!error) return 'new';
  if (error.code === '23505') return 'duplicate';
  console.error('[billing] could not record webhook event', error.code, error.message);
  return 'untracked';
}

async function releaseEvent(eventId: string | null) {
  if (!eventId) return;
  try {
    await billingAdminClient().from('billing_webhook_events').delete().eq('event_id', eventId.slice(0, 100));
  } catch (err) {
    console.error('[billing] could not release webhook event', err);
  }
}

export async function POST(req: Request) {
  const declared = Number(req.headers.get('content-length') || 0);
  if (declared > MAX_BODY_BYTES) {
    return NextResponse.json({ error: 'Payload too large' }, { status: 413 });
  }
  const raw = await req.text();
  if (raw.length > MAX_BODY_BYTES) {
    return NextResponse.json({ error: 'Payload too large' }, { status: 413 });
  }
  if (!verifyWebhookSignature(raw, req.headers.get('x-razorpay-signature'))) {
    logSecurityEvent('webhook_bad_signature', { source: 'razorpay', ip: getClientIp(req) });
    return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
  }

  let body: WebhookPayload;
  try {
    body = JSON.parse(raw) as WebhookPayload;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const event = typeof body.event === 'string' ? body.event : '';
  const payment = body.payload?.payment?.entity;
  const eventId = req.headers.get('x-razorpay-event-id');

  const claim = await claimEvent(eventId, event);
  if (claim === 'duplicate') {
    logSecurityEvent('webhook_duplicate', { source: 'razorpay', event, event_id: eventId });
    return NextResponse.json({ ok: true, duplicate: true });
  }

  try {
    if (event === 'payment.captured' || event === 'order.paid') {
      const orderId = payment?.order_id ?? body.payload?.order?.entity?.id;
      if (orderId && payment?.id) {
        // Paid access only when the amount and currency match our order.
        await markOrderPaid(orderId, payment.id, {
          amountPaise: typeof payment.amount === 'number' ? payment.amount : null,
          currency: typeof payment.currency === 'string' ? payment.currency : null,
        });
      }
    } else if (Object.hasOwn(SUBSCRIPTION_STATUS, event)) {
      const sub = body.payload?.subscription?.entity;
      if (sub?.id) {
        const charged = event === 'subscription.charged';
        const inr = !payment?.currency || payment.currency.toUpperCase() === 'INR';
        if (charged && !inr) {
          logSecurityEvent('payment_mismatch', { subscription_id: sub.id, currency: payment?.currency ?? null });
        } else {
          await syncSubscription({
            razorpaySubscriptionId: sub.id,
            status: SUBSCRIPTION_STATUS[event],
            currentEnd: sub.current_end ?? null,
            // Receipt only for a real charge.
            paymentAmountPaise: charged ? payment?.amount : undefined,
          });
        }
      }
    }
  } catch (err) {
    console.error('[billing] webhook failed', event, err);
    // Let Razorpay's retry run the event again.
    if (claim === 'new') await releaseEvent(eventId);
    // 500 makes Razorpay retry.
    return NextResponse.json({ error: 'Processing failed' }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
