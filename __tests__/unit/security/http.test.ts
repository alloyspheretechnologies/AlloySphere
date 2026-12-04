/**
 * @jest-environment node
 */
import { z } from 'zod';
import { HttpError, getClientIp, isSameOrigin, parseJsonBody, timingSafeEqual } from '@/lib/security/http';

const req = (headers: Record<string, string>, body?: string) =>
  new Request('https://alloysphere.online/api/x', { method: 'POST', headers, body });

describe('isSameOrigin (CSRF guard)', () => {
  it('accepts matching origin and host', () => {
    expect(isSameOrigin(req({ origin: 'https://alloysphere.online', host: 'alloysphere.online' }))).toBe(true);
  });
  it('rejects a foreign origin', () => {
    expect(isSameOrigin(req({ origin: 'https://evil.example', host: 'alloysphere.online' }))).toBe(false);
  });
  it('rejects a missing origin unless allowed', () => {
    expect(isSameOrigin(req({ host: 'alloysphere.online' }))).toBe(false);
    expect(isSameOrigin(req({ host: 'alloysphere.online' }), true)).toBe(true);
  });
  it('rejects a malformed origin', () => {
    expect(isSameOrigin(req({ origin: 'null', host: 'alloysphere.online' }))).toBe(false);
  });
});

describe('parseJsonBody', () => {
  const schema = z.object({ name: z.string().max(5) });

  it('parses a valid body', async () => {
    await expect(parseJsonBody(req({ 'content-type': 'application/json' }, '{"name":"ok"}'), schema)).resolves.toEqual({ name: 'ok' });
  });
  it('rejects wrong content type with 415', async () => {
    await expect(parseJsonBody(req({ 'content-type': 'text/plain' }, '{}'), schema)).rejects.toMatchObject({ status: 415 });
  });
  it('rejects malformed JSON with 400', async () => {
    await expect(parseJsonBody(req({ 'content-type': 'application/json' }, '{bad'), schema)).rejects.toMatchObject({ status: 400 });
  });
  it('rejects schema violations with 400 and no internals', async () => {
    const err = await parseJsonBody(req({ 'content-type': 'application/json' }, '{"name":"toolong"}'), schema).catch((e) => e);
    expect(err).toBeInstanceOf(HttpError);
    expect(err.publicMessage).toBe('Request body is invalid.');
  });
  it('rejects oversized bodies with 413', async () => {
    await expect(
      parseJsonBody(req({ 'content-type': 'application/json' }, JSON.stringify({ name: 'x'.repeat(100) })), schema, 50),
    ).rejects.toMatchObject({ status: 413 });
  });
});

describe('helpers', () => {
  it('timingSafeEqual compares correctly', () => {
    expect(timingSafeEqual('Bearer abc', 'Bearer abc')).toBe(true);
    expect(timingSafeEqual('Bearer abc', 'Bearer abd')).toBe(false);
    expect(timingSafeEqual('Bearer abc', 'Bearer abcd')).toBe(false);
  });
  it('getClientIp takes the first forwarded address', () => {
    expect(getClientIp(req({ 'x-forwarded-for': '1.2.3.4, 10.0.0.1' }))).toBe('1.2.3.4');
    expect(getClientIp(req({}))).toBe('unknown');
  });
});
