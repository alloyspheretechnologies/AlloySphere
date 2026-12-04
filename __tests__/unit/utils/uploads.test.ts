import { checkUpload, safeFileName, UPLOAD_RULES, MB } from '@/lib/uploads';

describe('safeFileName', () => {
  it('keeps simple names', () => {
    expect(safeFileName('deck.pdf')).toBe('deck.pdf');
  });

  it('replaces spaces, accents and symbols', () => {
    expect(safeFileName('Pitch Déck (final) #2.PDF')).toBe('Pitch-Deck-final-2.pdf');
  });

  it('never returns an empty base name', () => {
    expect(safeFileName('???.png')).toBe('file.png');
    expect(safeFileName('')).toBe('file');
  });

  it('caps length at 80 characters', () => {
    expect(safeFileName(`${'a'.repeat(200)}.jpeg`).length).toBeLessThanOrEqual(80);
  });
});

describe('checkUpload', () => {
  const file = (name: string, type: string, size: number) => ({ name, type, size });

  it('accepts a normal image', () => {
    expect(checkUpload(file('a.png', 'image/png', 2 * MB), UPLOAD_RULES.postMedia)).toBeNull();
  });

  it('rejects files over the limit', () => {
    expect(checkUpload(file('a.png', 'image/png', 11 * MB), UPLOAD_RULES.postMedia)).toMatch(/limit is 10 MB/);
  });

  it('rejects unsupported types', () => {
    expect(checkUpload(file('a.zip', 'application/zip', MB), UPLOAD_RULES.postAttachment)).toMatch(/supported file type/);
  });

  it('rejects empty files', () => {
    expect(checkUpload(file('a.pdf', 'application/pdf', 0), UPLOAD_RULES.postAttachment)).toMatch(/empty/);
  });
});
