import { fitImage, isJpeg, isStartupImageKind, ownImagePath } from '@/lib/startup/images';

const ID = '51000000-0000-0000-0000-000000000001';
const url = (path: string) => `https://x.supabase.co/storage/v1/object/public/startup-logos/${path}`;

describe('startup images', () => {
  it('fits a wide logo whole into a square', () => {
    expect(fitImage('logo', 1000, 250)).toEqual({ canvas: { width: 512, height: 512 }, draw: { x: 0, y: 192, width: 512, height: 128 } });
  });
  it('does not enlarge small pictures', () => {
    expect(fitImage('logo', 100, 100).canvas).toEqual({ width: 100, height: 100 });
    expect(fitImage('cover', 800, 200).canvas).toEqual({ width: 800, height: 200 });
  });
  it('makes a phone photo smaller and keeps its shape', () => {
    expect(fitImage('cover', 4000, 3000).canvas).toEqual({ width: 1200, height: 900 });
  });
  it('knows a JPEG by its content', () => {
    expect(isJpeg(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe(true);
    expect(isJpeg(new Uint8Array([0x3c, 0x73, 0x76, 0x67]))).toBe(false);
    expect(isJpeg(new Uint8Array())).toBe(false);
  });
  it('finds only files of this startup in this bucket', () => {
    expect(ownImagePath(url(`${ID}/a.jpg?v=1`), 'startup-logos', ID)).toBe(`${ID}/a.jpg`);
    for (const bad of [null, 'https://example.com/a.jpg', url('other/a.jpg'), url(`${ID}/../other/a.jpg`), url(`${ID}/`), url(ID)]) {
      expect(ownImagePath(bad, 'startup-logos', ID)).toBeNull();
    }
    expect(ownImagePath(url(`${ID}/a.jpg`), 'startup-covers', ID)).toBeNull();
  });
  it('accepts only the two kinds', () => {
    expect([isStartupImageKind('logo'), isStartupImageKind('cover'), isStartupImageKind('avatars'), isStartupImageKind(null)]).toEqual([true, true, false, false]);
  });
});
