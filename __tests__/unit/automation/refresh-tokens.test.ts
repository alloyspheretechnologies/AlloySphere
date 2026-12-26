/** @jest-environment node */
import { refreshTokens, sha256 } from '@/lib/mcp/oauth';

type Row = Record<string, string | null>;

/** One mcp_connections row behind the few query steps refreshTokens uses. */
function fakeDb(row: Row) {
  let deleted = false;
  const from = () => {
    const tests: ((r: Row) => boolean)[] = [];
    let patch: Row | null = null;
    let remove = false;
    const finish = () => {
      if (deleted || !tests.every((t) => t(row))) return { data: null, error: null };
      if (remove) deleted = true;
      if (patch) Object.assign(row, patch);
      return { data: { id: 'c', ...row }, error: null };
    };
    const is = (test: (v: string) => boolean, col: string) => {
      tests.push((r) => r[col] != null && test(r[col]!));
      return q;
    };
    const q = {
      update: (p: Row) => ((patch = p), q),
      delete: () => ((remove = true), q),
      select: () => q,
      eq: (c: string, v: string) => is((x) => x === v, c),
      gt: (c: string, v: string) => is((x) => x > v, c),
      gte: (c: string, v: string) => is((x) => x >= v, c),
      lt: (c: string, v: string) => is((x) => x < v, c),
      maybeSingle: async () => finish(),
      then: (done: (v: unknown) => void) => done(finish()),
    };
    return q;
  };
  return { db: { from } as never, isDeleted: () => deleted };
}

const OLD = 'asr_first';
const start = () => ({ refresh_hash: sha256(OLD), client_id: 'app', refresh_expires_at: '2999-01-01T00:00:00.000Z', prev_refresh_hash: null, rotated_at: null }) as Row;
const input = { refreshToken: OLD, clientId: 'app' };

describe('refreshTokens', () => {
  beforeAll(() => {
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-secret';
  });

  it('gives the same new tokens when the app repeats a refresh', async () => {
    const { db } = fakeDb(start());
    const first = await refreshTokens(db, input);
    const again = await refreshTokens(db, input);
    expect(first?.refresh_token).toMatch(/^asr_/);
    expect(first?.refresh_token).not.toBe(OLD);
    expect([again?.access_token, again?.refresh_token]).toEqual([first?.access_token, first?.refresh_token]);
    expect(await refreshTokens(db, { ...input, refreshToken: first!.refresh_token })).not.toBeNull();
  });

  it('does not repeat them for another app', async () => {
    const { db } = fakeDb(start());
    await refreshTokens(db, input);
    expect(await refreshTokens(db, { ...input, clientId: 'other' })).toBeNull();
  });

  it('ends the connection when an old token is used after a minute', async () => {
    const row = start();
    const { db, isDeleted } = fakeDb(row);
    await refreshTokens(db, input);
    row.rotated_at = new Date(Date.now() - 2 * 60_000).toISOString();
    expect(await refreshTokens(db, input)).toBeNull();
    expect(isDeleted()).toBe(true);
  });
});
