import 'server-only';

import { revalidatePath } from 'next/cache';

/** Clears the cached public pages of a startup after its team changes something on them. */
export function revalidateStartupPages(slug: string) {
  for (const path of [`/startup/${slug}`, `/startup/${slug}/journey`, '/opportunities']) revalidatePath(path);
  // Every role page: a deleted role must not stay up, and its address is not known here any more.
  revalidatePath('/(public)/opportunities/[id]', 'page');
}
