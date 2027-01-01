/**
 * Client-side checks and naming for files sent to Supabase Storage.
 * Storage enforces the same size and type limits per bucket; checking first
 * gives people a clear message instead of a generic upload error.
 */

export const MB = 1024 * 1024;

export const POST_MEDIA_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'] as const;
export const POST_ATTACHMENT_TYPES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/plain',
  'text/csv',
] as const;

export const UPLOAD_RULES = {
  postMedia: { maxBytes: 10 * MB, types: POST_MEDIA_TYPES as readonly string[], label: 'Images (JPG, PNG, WebP, GIF)' },
  postAttachment: { maxBytes: 20 * MB, types: POST_ATTACHMENT_TYPES as readonly string[], label: 'PDF, Word, PowerPoint, Excel, TXT or CSV' },
  avatar: { maxBytes: 5 * MB, types: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'] as readonly string[], label: 'JPG, PNG, WebP or GIF' },
  /** Made smaller in the browser before it is sent. */
  startupImage: { maxBytes: 20 * MB, types: ['image/jpeg', 'image/png', 'image/webp'] as readonly string[], label: 'JPG, PNG or WebP' },
  resume: { maxBytes: 10 * MB, types: ['application/pdf'] as readonly string[], label: 'PDF' },
} as const;

export type UploadRule = (typeof UPLOAD_RULES)[keyof typeof UPLOAD_RULES];

/** Returns a message explaining why the file can't be uploaded, or null if it's fine. */
export function checkUpload(file: Pick<File, 'name' | 'size' | 'type'>, rule: UploadRule): string | null {
  if (file.size === 0) return `"${file.name}" is empty.`;
  if (file.size > rule.maxBytes) {
    return `"${file.name}" is ${(file.size / MB).toFixed(1)} MB. The limit is ${rule.maxBytes / MB} MB.`;
  }
  if (!rule.types.includes(file.type)) {
    return `"${file.name}" isn't a supported file type. Use ${rule.label}.`;
  }
  return null;
}

/**
 * A storage-safe version of a file name: ASCII letters, digits, dot, dash and
 * underscore only, at most 80 characters, keeping the extension. Storage keys
 * with spaces, accents or symbols are rejected or produce broken URLs.
 */
export function safeFileName(name: string): string {
  const dot = name.lastIndexOf('.');
  const rawBase = dot > 0 ? name.slice(0, dot) : name;
  const rawExt = dot > 0 ? name.slice(dot + 1) : '';
  const clean = (s: string) =>
    s
      .normalize('NFKD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^A-Za-z0-9._-]+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^[-.]+|[-.]+$/g, '');
  const ext = clean(rawExt).toLowerCase().slice(0, 10);
  const base = (clean(rawBase) || 'file').slice(0, 80 - (ext ? ext.length + 1 : 0));
  return ext ? `${base}.${ext}` : base;
}
