/**
 * @jest-environment node
 *
 * The "before you ship" payment checks: an invalid signature is rejected,
 * the same event replayed is applied once, and the paid amount and currency
 * reach the order check.
 */
import { createHmac } from 'node:crypto';

const insertResults: Array<{ error: { code: string; message: string } | null }> = [];
const insert = jest.fn(async () => insertResults.shift() ?? { error: null });
const del = jest.fn(() => ({ eq: jest.fn(async () => ({ error: null })) }));
const markOrderPaid = jest.fn(async () => ({ ok: true }));
const syncSubscription = jest.fn(async () => undefined);

jest.mock('@/lib/billing/server', () => ({
  billingAdminClient: () => ({ from: () => ({ insert, delete: del }) }),
  markOrderPaid: (...args: unknown[]) => markOrderPaid(...(args as [])),
  syncSubscription: (...args: unknown[]) => syncSubscription(...(args as [])),
}));
jest.mock('@sentry/nextjs', () => ({ captureMessage: jest.fn() }));

import { POST } from '@/app/api/webhooks/razorpay/route';

const SECRET = 'whsec_test_secret_value';
const sign = (body: string) => createHmac('sha256', SECRET).update(body).digest('hex');

function request(body: string, headers: Record<string, string> = {}) {
  return new Request('https://alloysphere.online/api/webhooks/razorpay', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body,
  });
}

const paidBody = JSON.stringify({
  event: 'payment.captured',
  payload: { payment: { entity: { id: 'pay_1', order_id: 'order_1', amount: 199900, currency: 'INR' } } },
});

beforeEach(() => {
  process.env.RAZORPAY_WEBHOOK_SECRET = SECRET;
  insertResults.length = 0;
  jest.clearAllMocks();
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  jest.spyOn(console, 'error').mockImplementation(() => {});
});

describe('POST /api/webhooks/razorpay', () => {
  it('rejects an invalid signature and grants nothing', async () => {
    const res = await POST(request(paidBody, { 'x-razorpay-signature': 'deadbeef' }));
    expect(res.status).toBe(401);
    expect(markOrderPaid).not.toHaveBeenCalled();
  });

  it('passes the paid amount and currency to the order check', async () => {
    const res = await POST(request(paidBody, { 'x-razorpay-signature': sign(paidBody), 'x-razorpay-event-id': 'evt_1' }));
    expect(res.status).toBe(200);
    expect(markOrderPaid).toHaveBeenCalledWith('order_1', 'pay_1', { amountPaise: 199900, currency: 'INR' });
  });

  it('applies a replayed event only once', async () => {
    insertResults.push({ error: null }, { error: { code: '23505', message: 'duplicate key' } });
    const headers = { 'x-razorpay-signature': sign(paidBody), 'x-razorpay-event-id': 'evt_2' };
    await POST(request(paidBody, headers));
    const replay = await POST(request(paidBody, headers));
    expect(replay.status).toBe(200);
    expect(await replay.json()).toEqual({ ok: true, duplicate: true });
    expect(markOrderPaid).toHaveBeenCalledTimes(1);
  });

  it('frees the event id when processing fails so the retry can run', async () => {
    markOrderPaid.mockRejectedValueOnce(new Error('db down'));
    const res = await POST(request(paidBody, { 'x-razorpay-signature': sign(paidBody), 'x-razorpay-event-id': 'evt_3' }));
    expect(res.status).toBe(500);
    expect(del).toHaveBeenCalled();
  });

  it('ignores prototype names posing as subscription events', async () => {
    const body = JSON.stringify({ event: 'constructor', payload: { subscription: { entity: { id: 'sub_1' } } } });
    const res = await POST(request(body, { 'x-razorpay-signature': sign(body) }));
    expect(res.status).toBe(200);
    expect(syncSubscription).not.toHaveBeenCalled();
  });

  it('refuses oversized bodies before hashing them', async () => {
    const res = await POST(request('x'.repeat(300 * 1024), { 'x-razorpay-signature': 'aa' }));
    expect(res.status).toBe(413);
  });
});
