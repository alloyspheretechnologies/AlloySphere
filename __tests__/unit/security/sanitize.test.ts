import { escapeHtml, parseSelfServiceRole, safeRelativePath, singleLine } from '@/lib/security/sanitize';

describe('safeRelativePath (open redirect / phishing link guard)', () => {
  it.each(['/home', '/pitch-requests?id=1', '/startup/alpha#team'])('accepts in-app path %s', (p) => {
    expect(safeRelativePath(p)).toBe(p);
  });

  it.each([
    'https://evil.example',
    '//evil.example',
    '/\\evil.example',
    'javascript:alert(1)',
    '/foo\nbar',
    'home',
    '',
    null,
    42,
  ])('rejects %p', (p) => {
    expect(safeRelativePath(p)).toBeNull();
  });

  it('returns the fallback when rejected', () => {
    expect(safeRelativePath('//evil.example', '/role-selection')).toBe('/role-selection');
  });
});

describe('parseSelfServiceRole', () => {
  it.each(['founder', 'talent', 'investor'])('allows %s', (r) => expect(parseSelfServiceRole(r)).toBe(r));
  it.each(['admin', 'ADMIN', 'owner', '', undefined, 'founder; admin'])('rejects %p', (r) => {
    expect(parseSelfServiceRole(r)).toBeNull();
  });
});

describe('escapeHtml', () => {
  it('neutralises HTML injection', () => {
    expect(escapeHtml('<img src=x onerror="alert(1)">&\'')).toBe('&lt;img src=x onerror=&quot;alert(1)&quot;&gt;&amp;&#39;');
  });
  it('handles null/undefined', () => {
    expect(escapeHtml(null)).toBe('');
    expect(escapeHtml(undefined)).toBe('');
  });
});

describe('singleLine', () => {
  it('strips line breaks (email header injection) and caps length', () => {
    expect(singleLine('Hi\r\nBcc: victim@example.com', 100)).toBe('Hi Bcc: victim@example.com');
    expect(singleLine('x'.repeat(500), 10)).toHaveLength(10);
  });
});
