/** Where a post's pictures and documents sit in storage, so deleting the post can delete them too. */
interface PostFiles {
  media_urls?: string[] | null;
  attachments?: { bucket?: string; path?: string }[] | null;
}

const MARKER = '/post-media/';

export function postFilePaths(post: PostFiles): { media: string[]; documents: string[] } {
  return {
    media: (post.media_urls ?? [])
      .map((u) => (u.includes(MARKER) ? decodeURIComponent(u.slice(u.indexOf(MARKER) + MARKER.length)) : u))
      .filter((p) => !p.startsWith('http')),
    documents: (post.attachments ?? []).filter((a) => a.bucket === 'post-attachments' && a.path).map((a) => a.path as string),
  };
}
