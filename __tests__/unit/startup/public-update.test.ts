import { canBePublic, isSameUpdate, toPublicUpdate } from '@/lib/startup/public-update';

describe('public updates', () => {
  it('uses a short first line as the title and keeps the rest', () => {
    expect(toPublicUpdate('First demo works\n\nIt reads 40 plates a minute.')).toEqual({
      title: 'First demo works',
      content: 'It reads 40 plates a minute.',
    });
    expect(toPublicUpdate('  Done.  ')).toEqual({ title: 'Done.', content: null });
    expect(toPublicUpdate('   ')).toBeNull();
  });

  it('never loses text when the first line is long', () => {
    const twoSentences = `We tested v2.5 on campus. ${'It held up well in the rain. '.repeat(6)}`.trim();
    expect(toPublicUpdate(twoSentences)?.title).toBe('We tested v2.5 on campus.');
    const oneSentence = 'word '.repeat(60).trim();
    const update = toPublicUpdate(oneSentence)!;
    expect(update.title.length).toBeLessThanOrEqual(120);
    expect(update.content).toBe(oneSentence);
    for (const text of [twoSentences, oneSentence]) expect(isSameUpdate(toPublicUpdate(text)!, text)).toBe(true);
  });

  it('matches the post an approved AI draft creates, and nothing else', () => {
    const update = { title: 'Pilot started', content: 'Two hostels.' };
    expect(isSameUpdate(update, 'Pilot started\n\nTwo hostels.')).toBe(true);
    expect(isSameUpdate(update, 'Pilot started')).toBe(false);
    expect(isSameUpdate({ title: 'Pilot started', content: null }, 'Something else')).toBe(false);
  });

  it('keeps investor updates and documents with members', () => {
    expect(canBePublic('investor_update')).toBe(false);
    expect(canBePublic('document_share')).toBe(false);
    expect(canBePublic('milestone')).toBe(true);
  });
});
