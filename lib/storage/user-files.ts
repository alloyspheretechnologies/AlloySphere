import type { SupabaseClient } from '@supabase/supabase-js';

/** Buckets where each person's files sit in a folder named after their auth id (storage policies). */
export const USER_BUCKETS = ['avatars', 'profile_documents', 'post-media', 'post-attachments', 'media', 'startup_documents'];

const PAGE = 100;
/** Data room files are at <auth id>/<startup id>/<file>, so two levels below the person's folder is enough. */
const MAX_DEPTH = 3;

async function listFolder(admin: SupabaseClient, bucket: string, folder: string, depth = 0): Promise<string[]> {
  const files: string[] = [];
  for (let offset = 0; ; offset += PAGE) {
    const { data, error } = await admin.storage.from(bucket).list(folder, { limit: PAGE, offset });
    if (error) throw error;
    for (const item of data ?? []) {
      const path = `${folder}/${item.name}`;
      // Folders come back without an id.
      if (item.id) files.push(path);
      else if (depth < MAX_DEPTH) files.push(...(await listFolder(admin, bucket, path, depth + 1)));
    }
    if ((data ?? []).length < PAGE) return files;
  }
}

/** Every file this person uploaded, per bucket. A bucket that can't be read is reported, not skipped silently. */
export async function listUserFiles(admin: SupabaseClient, authUserId: string) {
  const found: { bucket: string; paths: string[] }[] = [];
  const failed: string[] = [];
  await Promise.all(
    USER_BUCKETS.map(async (bucket) => {
      try {
        const paths = await listFolder(admin, bucket, authUserId);
        if (paths.length) found.push({ bucket, paths });
      } catch {
        failed.push(bucket);
      }
    })
  );
  return { found, failed };
}

/** Returns the buckets where files could not be removed. */
export async function removeUserFiles(admin: SupabaseClient, files: { bucket: string; paths: string[] }[]): Promise<string[]> {
  const failed: string[] = [];
  for (const { bucket, paths } of files) {
    for (let i = 0; i < paths.length; i += PAGE) {
      const { error } = await admin.storage.from(bucket).remove(paths.slice(i, i + PAGE));
      if (error) {
        failed.push(bucket);
        break;
      }
    }
  }
  return failed;
}
