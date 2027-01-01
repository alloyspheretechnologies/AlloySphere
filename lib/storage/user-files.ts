import type { SupabaseClient } from '@supabase/supabase-js';

/** Buckets where each person's files sit in a folder named after their auth id (storage policies). */
export const USER_BUCKETS = ['avatars', 'profile_documents', 'post-media', 'post-attachments', 'media', 'startup_documents'];

/** Buckets where files sit in a folder named after the startup. */
export const STARTUP_BUCKETS = ['startup-logos', 'startup-covers'];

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

/**
 * Every file this person uploaded, per bucket, and the pictures of the startups
 * they own. A bucket that can't be read is reported, not skipped silently.
 */
export async function listUserFiles(admin: SupabaseClient, authUserId: string, ownedStartupIds: string[] = []) {
  const found: { bucket: string; paths: string[] }[] = [];
  const failed: string[] = [];
  const places = [
    ...USER_BUCKETS.map((bucket) => ({ bucket, folder: authUserId })),
    ...STARTUP_BUCKETS.flatMap((bucket) => ownedStartupIds.map((folder) => ({ bucket, folder }))),
  ];
  await Promise.all(
    places.map(async ({ bucket, folder }) => {
      try {
        const paths = await listFolder(admin, bucket, folder);
        if (paths.length) found.push({ bucket, paths });
      } catch {
        failed.push(bucket);
      }
    })
  );
  return { found, failed };
}

/** Every file of a startup: its logo and cover, and the data room files its team uploaded. */
export async function listStartupFiles(admin: SupabaseClient, startupId: string) {
  const found: { bucket: string; paths: string[] }[] = [];
  const failed: string[] = [];
  for (const bucket of STARTUP_BUCKETS) {
    try {
      const paths = await listFolder(admin, bucket, startupId);
      if (paths.length) found.push({ bucket, paths });
    } catch {
      failed.push(bucket);
    }
  }
  const { data, error } = await admin.from('startup_documents').select('file_url').eq('startup_id', startupId);
  if (error) failed.push('startup_documents');
  // Files sit at <uploader>/<startup id>/<file>. Skip anything else a row may point at.
  const paths = (data ?? []).map((d) => d.file_url as string).filter((p) => p?.split('/')[1] === startupId);
  if (paths.length) found.push({ bucket: 'startup_documents', paths });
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
