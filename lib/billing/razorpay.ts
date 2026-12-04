import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * Minimal Razorpay REST client (no SDK dependency).
 *
 * Env:
 *   NEXT_PUBLIC_RAZORPAY_KEY_ID   key id (safe to expose to Checkout)
 *   RAZORPAY_KEY_SECRET           key secret (server only)
 *   RAZORPAY_WEBHOOK_SECRET       webhook secret set in the Razorpay dashboard
 *   RAZORPAY_PLAN_*               Razorpay plan ids for subscription plans
 */

const API_BASE = 'https://api.razorpay.com/v1';

export class RazorpayConfigError extends Error {}

function credentials() {
  const keyId = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) {
    throw new RazorpayConfigError('Razorpay keys are not configured');
  }
  return { keyId, keySecret };
}

export function getRazorpayKeyId(): string {
  return credentials().keyId;
}

async function razorpayRequest<T>(path: string, body: Record<string, unknown>): Promise<T> {
  const { keyId, keySecret } = credentials();
  const res = await fetch(`${API_BASE}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`,
    },
    body: JSON.stringify(body),
    cache: 'no-store',
  });
  const json = (await res.json().catch(() => ({}))) as T & { error?: { description?: string } };
  if (!res.ok) {
    throw new Error(`Razorpay ${path} failed (${res.status}): ${json.error?.description ?? 'unknown error'}`);
  }
  return json;
}

export interface RazorpayOrder {
  id: string;
  amount: number;
  currency: string;
  receipt?: string;
}

export function createOrder(input: {
  amountPaise: number;
  receipt: string;
  notes: Record<string, string>;
}): Promise<RazorpayOrder> {
  return razorpayRequest<RazorpayOrder>('/orders', {
    amount: input.amountPaise,
    currency: 'INR',
    receipt: input.receipt,
    notes: input.notes,
  });
}

export interface RazorpaySubscription {
  id: string;
  status: string;
  plan_id: string;
  current_end?: number | null;
}

export function createSubscription(input: {
  planId: string;
  /** Number of billing cycles. Razorpay requires a finite count. */
  totalCount: number;
  notes: Record<string, string>;
}): Promise<RazorpaySubscription> {
  return razorpayRequest<RazorpaySubscription>('/subscriptions', {
    plan_id: input.planId,
    total_count: input.totalCount,
    customer_notify: 1,
    notes: input.notes,
  });
}

function hmacHex(secret: string, payload: string): string {
  return createHmac('sha256', secret).update(payload).digest('hex');
}

/** Constant-time comparison of two hex signatures. */
export function signaturesMatch(expected: string, received: string): boolean {
  if (typeof received !== 'string' || !/^[0-9a-f]+$/i.test(received)) return false;
  const a = Buffer.from(expected, 'hex');
  const b = Buffer.from(received, 'hex');
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Checkout signature for a one-time order: HMAC(order_id|payment_id). */
export function verifyOrderSignature(
  orderId: string,
  paymentId: string,
  signature: string,
  secret = process.env.RAZORPAY_KEY_SECRET ?? ''
): boolean {
  if (!secret) return false;
  return signaturesMatch(hmacHex(secret, `${orderId}|${paymentId}`), signature);
}

/** Checkout signature for a subscription: HMAC(payment_id|subscription_id). */
export function verifySubscriptionSignature(
  subscriptionId: string,
  paymentId: string,
  signature: string,
  secret = process.env.RAZORPAY_KEY_SECRET ?? ''
): boolean {
  if (!secret) return false;
  return signaturesMatch(hmacHex(secret, `${paymentId}|${subscriptionId}`), signature);
}

/** Webhook signature: HMAC of the raw request body with the webhook secret. */
export function verifyWebhookSignature(
  rawBody: string,
  signature: string | null,
  secret = process.env.RAZORPAY_WEBHOOK_SECRET ?? ''
): boolean {
  if (!secret || !signature) return false;
  return signaturesMatch(hmacHex(secret, rawBody), signature);
}
