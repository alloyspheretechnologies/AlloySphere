/**
 * Turns a post into an update for the startup's public page, which shows a
 * title and, under it, the rest of the text.
 */
const TITLE_MAX = 120;

/** Written for investors or tied to a file, so they stay with signed-in members. */
const MEMBERS_ONLY = new Set(['investor_update', 'document_share']);

export function canBePublic(postType: string): boolean {
  return !MEMBERS_ONLY.has(postType);
}

export function toPublicUpdate(raw: string): { title: string; content: string | null } | null {
  const text = raw.trim();
  if (!text) return null;
  const [firstLine] = text.split('\n', 1);
  // The first line if it is short, else its first sentence.
  const sentence = firstLine.match(/^.+?[.!?](?=\s|$)/)?.[0] ?? firstLine;
  const title = firstLine.length <= TITLE_MAX ? firstLine : sentence;
  if (title.length <= TITLE_MAX) {
    return { title: title.trim(), content: text.slice(title.length).trim() || null };
  }
  // One very long sentence: cut the title at a word and keep the full text below it.
  const cut = title.slice(0, TITLE_MAX - 1).replace(/\s+\S*$/, '');
  return { title: `${cut}…`, content: text };
}

const squash = (s: string) => s.replace(/\s+/g, '');

/** True when a public update carries the same text as a post, so a page can list it once. */
export function isSameUpdate(update: { title: string; content: string | null }, postContent: string): boolean {
  const post = squash(postContent);
  return squash(update.title + (update.content ?? '')) === post || squash(update.content ?? '') === post;
}

/**
 * Public pages are cached for five minutes. Ask for a fresh copy so the next
 * person who opens a shared link sees the change. Failing only means a wait.
 */
export async function refreshPublicPage(slug: string): Promise<void> {
  try {
    await fetch(`/api/startups/${encodeURIComponent(slug)}/refresh`, { method: 'POST' });
  } catch {
    /* offline: the page catches up on its own */
  }
}
