/**
 * @jest-environment node
 */
import { createHmac } from 'node:crypto';

jest.mock('server-only', () => ({}));

import {
  verifyOrderSignature,
  verifySubscriptionSignature,
  verifyWebhookSignature,
} from '@/lib/billing/razorpay';
import { PLANS, formatInr, isPlanCode, isBillingEnabled } from '@/lib/billing/plans';

const SECRET = 'test_secret';
const sign = (payload: string, secret = SECRET) => createHmac('sha256', secret).update(payload).digest('hex');

describe('Razorpay signatures', () => {
  it('accepts a valid order signature and rejects a tampered one', () => {
    const sig = sign('order_1|pay_1');
    expect(verifyOrderSignature('order_1', 'pay_1', sig, SECRET)).toBe(true);
    expect(verifyOrderSignature('order_2', 'pay_1', sig, SECRET)).toBe(false);
    expect(verifyOrderSignature('order_1', 'pay_1', 'zz', SECRET)).toBe(false);
  });

  it('uses payment_id|subscription_id for subscriptions', () => {
    const sig = sign('pay_1|sub_1');
    expect(verifySubscriptionSignature('sub_1', 'pay_1', sig, SECRET)).toBe(true);
    expect(verifySubscriptionSignature('sub_1', 'pay_1', sign('sub_1|pay_1'), SECRET)).toBe(false);
  });

  it('verifies webhooks against the raw body and refuses a missing secret', () => {
    const body = '{"event":"order.paid"}';
    expect(verifyWebhookSignature(body, sign(body), SECRET)).toBe(true);
    expect(verifyWebhookSignature(body + ' ', sign(body), SECRET)).toBe(false);
    expect(verifyWebhookSignature(body, null, SECRET)).toBe(false);
    expect(verifyWebhookSignature(body, sign(body), '')).toBe(false);
  });
});

describe('plan catalog', () => {
  it('matches the approved prices', () => {
    expect(PLANS.founder_pro_monthly.amountPaise).toBe(49_900);
    expect(PLANS.founder_pro_yearly.amountPaise).toBe(499_900);
    expect(PLANS.founder_pro_early_monthly.amountPaise).toBe(29_900);
    expect(PLANS.cohort_seat.amountPaise).toBe(199_900);
    expect(PLANS.job_boost.amountPaise).toBe(49_900);
    expect(PLANS.investor_pro_monthly.amountPaise).toBe(299_900);
  });

  it('keeps talent free and Investor Pro closed for now', () => {
    expect(PLANS.talent_free.amountPaise).toBe(0);
    expect(PLANS.investor_pro_monthly.purchasable).toBe(false);
    expect(PLANS.investor_pro_yearly.purchasable).toBe(false);
  });

  it('formats rupees and validates codes', () => {
    expect(formatInr(49_900)).toBe('₹499');
    expect(formatInr(499_900)).toBe('₹4,999');
    expect(isPlanCode('cohort_seat')).toBe(true);
    expect(isPlanCode('toString')).toBe(false);
  });

  it('keeps billing off unless explicitly enabled', () => {
    const prev = process.env.NEXT_PUBLIC_BILLING_ENABLED;
    delete process.env.NEXT_PUBLIC_BILLING_ENABLED;
    expect(isBillingEnabled()).toBe(false);
    process.env.NEXT_PUBLIC_BILLING_ENABLED = 'true';
    expect(isBillingEnabled()).toBe(true);
    process.env.NEXT_PUBLIC_BILLING_ENABLED = prev;
  });
});
