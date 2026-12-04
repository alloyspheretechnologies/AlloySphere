import { sanitizeSearchInput } from '@/lib/utils';

describe('sanitizeSearchInput', () => {
  it('keeps ordinary search text', () => {
    expect(sanitizeSearchInput('fintech')).toBe('fintech');
  });

  it('escapes LIKE wildcards and backslashes', () => {
    expect(sanitizeSearchInput('50%_off\\')).toBe('50\\%\\_off\\\\');
  });

  it('removes characters that would change a PostgREST .or() filter', () => {
    const out = sanitizeSearchInput('a,status.eq.closed)("x');
    expect(out).not.toMatch(/[,()"]/);
  });

  it('caps very long input', () => {
    expect(sanitizeSearchInput('x'.repeat(500)).length).toBe(100);
  });
});
