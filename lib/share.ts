import { SITE_URL } from '@/lib/seo/config';

/** Absolute URL on the public site, for share links and OG images. */
export function absoluteUrl(path: string): string {
  const base = SITE_URL.replace(/\/+$/, '');
  return `${base}${path.startsWith('/') ? path : `/${path}`}`;
}

export interface ShareTargets {
  linkedin: string;
  whatsapp: string;
  x: string;
  email: string;
}

/** Share intents. Each opens the person's own app; nothing is sent for them. */
export function shareTargets(url: string, text: string, subject = 'Have a look at this on AlloySphere'): ShareTargets {
  const u = encodeURIComponent(url);
  const t = encodeURIComponent(text);
  return {
    linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${u}`,
    whatsapp: `https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`,
    x: `https://twitter.com/intent/tweet?text=${t}&url=${u}`,
    email: `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(`${text}\n\n${url}`)}`,
  };
}
