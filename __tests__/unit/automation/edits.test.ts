/** @jest-environment node */
import { EDIT_FIELDS, CHANGE_SCHEMAS, EDIT_SCHEMAS, onlyChanges, showValue, type EditKind } from '@/lib/automation/edits';
import { ACTION_SCHEMAS, LOCKED_FIELDS, firstIssue } from '@/lib/automation/types';
import { postFilePaths } from '@/lib/posts/files';

describe('suggested changes', () => {
  it('keeps only fields that really change, with the old value', () => {
    const current = { headline: 'Old', bio: null, skills: [], location: 'Guntur' };
    expect(onlyChanges(current, { headline: 'New', bio: '', skills: [], location: 'Guntur', name: undefined })).toEqual({
      changes: { headline: 'New' },
      before: { headline: 'Old' },
    });
    expect(onlyChanges({}, { firm_name: 'Fund' }).before).toEqual({ firm_name: null });
  });

  it('has a label for every field that can change, so nothing changes unseen', () => {
    for (const kind of Object.keys(CHANGE_SCHEMAS) as EditKind[]) {
      const shown = EDIT_FIELDS[kind].map((f) => f.key).sort();
      const shape = (CHANGE_SCHEMAS[kind] as unknown as { shape: object }).shape;
      expect(shown).toEqual(Object.keys(shape).sort());
      expect(LOCKED_FIELDS[kind]).toContain('before');
    }
  });

  it('refuses fields a person must change themselves', () => {
    for (const key of ['role', 'username', 'is_public', 'avatar_url', 'user_id']) {
      expect(CHANGE_SCHEMAS.profile_edit.safeParse({ [key]: 'x' }).success).toBe(false);
    }
    for (const key of ['visibility', 'logo_url', 'owner_id', 'status', 'slug', 'founder_name']) {
      expect(CHANGE_SCHEMAS.startup_edit.safeParse({ [key]: 'x' }).success).toBe(false);
    }
  });

  it('refuses an empty draft, and a change that was not shown', () => {
    expect(EDIT_SCHEMAS.startup_edit.safeParse({ changes: {}, before: {} }).success).toBe(false);
    const r = ACTION_SCHEMAS.startup_edit.safeParse({ changes: { name: 'Acme' }, before: {} });
    expect(r.success ? '' : firstIssue(r.error)).toMatch(/changed more than it showed/);
  });

  it('cleans links and names the field in errors', () => {
    expect(CHANGE_SCHEMAS.profile_edit.parse({ linkedin_url: 'linkedin.com/in/a', github_url: '' })).toEqual({ linkedin_url: 'https://linkedin.com/in/a', github_url: null });
    const r = EDIT_SCHEMAS.profile_edit.safeParse({ changes: { portfolio_url: 'javascript:alert(1)' }, before: { portfolio_url: null } });
    expect(r.success ? '' : firstIssue(r.error)).toMatch(/^Portfolio url: Use a full web address/);
  });

  it('shows values in words', () => {
    const f = (kind: EditKind, key: string) => EDIT_FIELDS[kind].find((x) => x.key === key)!;
    expect(showValue(f('role_edit', 'salary_min'), 500000)).toBe('5,00,000');
    expect(showValue(f('role_edit', 'status'), 'closed')).toBe('Closed');
    expect(showValue(f('profile_edit', 'preferred_stages'), ['mvp', 'seed'])).toBe('MVP, Pre-Seed / Seed');
    expect(showValue(f('profile_edit', 'bio'), null)).toBe('');
  });
});

it('finds the files of a deleted post, and leaves outside links alone', () => {
  expect(
    postFilePaths({
      media_urls: ['https://x.supabase.co/storage/v1/object/public/post-media/u/1-a%20b.png', 'u/2.png', 'https://elsewhere.test/c.png'],
      attachments: [{ bucket: 'post-attachments', path: 'u/d.pdf' }, { bucket: 'other', path: 'x' }],
    }),
  ).toEqual({ media: ['u/1-a b.png', 'u/2.png'], documents: ['u/d.pdf'] });
});
