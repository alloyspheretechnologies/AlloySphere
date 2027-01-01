/** Startup logo and cover: shared by the upload box (browser) and the API route (server). */

export type StartupImageKind = 'logo' | 'cover';

export const STARTUP_IMAGES = {
  logo: { bucket: 'startup-logos', column: 'logo_url', width: 512, height: 512 },
  cover: { bucket: 'startup-covers', column: 'cover_image', width: 1600, height: 900 },
} as const;

/** Largest prepared picture the server takes. Prepared pictures are far smaller. */
export const STARTUP_IMAGE_MAX_BYTES = 3 * 1024 * 1024;

export function isStartupImageKind(v: unknown): v is StartupImageKind {
  return v === 'logo' || v === 'cover';
}

/** The browser always sends a JPEG, so the server takes nothing else. Checked by content, not by name. */
export function isJpeg(bytes: Uint8Array): boolean {
  return bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
}

/** The storage path behind a saved address, or null when it isn't this startup's own file. */
export function ownImagePath(url: string | null | undefined, bucket: string, startupId: string): string | null {
  const marker = `/storage/v1/object/public/${bucket}/`;
  const at = url?.indexOf(marker) ?? -1;
  if (!url || at < 0) return null;
  const path = url.slice(at + marker.length).split(/[?#]/)[0];
  const [folder, file, ...rest] = path.split('/');
  return folder === startupId && file && !rest.length && !file.includes('..') ? path : null;
}

export interface Fit {
  canvas: { width: number; height: number };
  draw: { x: number; y: number; width: number; height: number };
}

/**
 * A logo is fitted whole into a square, so wide logos aren't cut. A cover keeps
 * its shape and is only made smaller.
 */
export function fitImage(kind: StartupImageKind, width: number, height: number): Fit {
  const max = STARTUP_IMAGES[kind];
  if (kind === 'logo') {
    const side = Math.min(max.width, Math.max(width, height));
    const scale = side / Math.max(width, height);
    const w = Math.max(1, Math.round(width * scale));
    const h = Math.max(1, Math.round(height * scale));
    return { canvas: { width: side, height: side }, draw: { x: Math.round((side - w) / 2), y: Math.round((side - h) / 2), width: w, height: h } };
  }
  const scale = Math.min(1, max.width / width, max.height / height);
  const w = Math.max(1, Math.round(width * scale));
  const h = Math.max(1, Math.round(height * scale));
  return { canvas: { width: w, height: h }, draw: { x: 0, y: 0, width: w, height: h } };
}
