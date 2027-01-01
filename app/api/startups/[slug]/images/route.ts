import { revalidatePath } from 'next/cache';
import { getProfileContext, type ProfileContext } from '@/lib/security/auth';
import { handleRouteError, isSameOrigin, jsonError } from '@/lib/security/http';
import { RATE_LIMITS, rateLimit, tooManyRequests } from '@/lib/security/rate-limit';
import { isJpeg, isStartupImageKind, ownImagePath, STARTUP_IMAGE_MAX_BYTES, STARTUP_IMAGES, type StartupImageKind } from '@/lib/startup/images';
import { createSupabaseAdminClient } from '@/lib/supabase/server';

/**
 * Adds, replaces or removes a startup's logo or cover.
 *
 * Open to the owner and the startup's admins. Files are written with the
 * service role because the storage policies know only the owner and have no
 * rule for removing covers. The row is changed as the person, so the database
 * checks the same right once more.
 */
type Params = { params: Promise<{ slug: string }> };

async function authorize(req: Request, slug: string) {
  if (!isSameOrigin(req)) return { refused: jsonError(403, 'Cross-site requests are not allowed.') };
  const ctx = await getProfileContext();
  if (!ctx) return { refused: jsonError(401, 'Please sign in first.') };
  const limit = await rateLimit(RATE_LIMITS.startupImage, ctx.user.id);
  if (!limit.allowed) return { refused: tooManyRequests(limit) };

  const { data: startup } = await ctx.supabase.from('startups').select('id, slug, owner_id, logo_url, cover_image').eq('slug', slug).maybeSingle();
  if (!startup) return { refused: jsonError(404, 'Startup not found.') };
  if (startup.owner_id !== ctx.profile.id) {
    const { data: member } = await ctx.supabase
      .from('startup_members')
      .select('id')
      .eq('startup_id', startup.id)
      .eq('user_id', ctx.profile.id)
      .eq('status', 'active')
      .in('role', ['owner', 'admin'])
      .maybeSingle();
    if (!member) return { refused: jsonError(403, 'Only the startup owner and admins can change its pictures.') };
  }
  return { ctx, startup: startup as { id: string; slug: string; logo_url: string | null; cover_image: string | null } };
}

async function saveUrl(ctx: ProfileContext, startupId: string, kind: StartupImageKind, url: string | null): Promise<boolean> {
  const { data, error } = await ctx.supabase
    .from('startups')
    .update({ [STARTUP_IMAGES[kind].column]: url })
    .eq('id', startupId)
    .select('id')
    .maybeSingle();
  if (error) console.error('[api/startups/images]', error.message);
  return !error && !!data;
}

async function removeFile(admin: Awaited<ReturnType<typeof createSupabaseAdminClient>>, bucket: string, path: string | null) {
  if (!path) return;
  const { error } = await admin.storage.from(bucket).remove([path]);
  if (error) console.error(`[api/startups/images] file left in ${bucket}: ${path}`, error.message);
}

function refresh(slug: string) {
  for (const path of ['/', '/discover', `/startup/${slug}`, `/startup/${slug}/journey`, '/opportunities']) revalidatePath(path);
}

export async function POST(req: Request, { params }: Params) {
  try {
    // Refuse a large body before reading it.
    if (Number(req.headers.get('content-length') ?? 0) > STARTUP_IMAGE_MAX_BYTES + 10_000) return jsonError(413, 'That picture is too large.');
    const { refused, ctx, startup } = await authorize(req, (await params).slug);
    if (refused) return refused;

    const form = await req.formData().catch(() => null);
    const kind = form?.get('kind');
    const file = form?.get('file');
    if (!isStartupImageKind(kind) || !(file instanceof Blob)) return jsonError(400, 'Choose a picture to upload.');
    if (file.size > STARTUP_IMAGE_MAX_BYTES) return jsonError(413, 'That picture is too large.');
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (!isJpeg(bytes)) return jsonError(415, 'That file is not a picture we can use.');

    const { bucket, column } = STARTUP_IMAGES[kind];
    const admin = await createSupabaseAdminClient();
    // A new name each time, so browsers and the image cache never show the old picture.
    const path = `${startup.id}/${crypto.randomUUID()}.jpg`;
    const { error } = await admin.storage.from(bucket).upload(path, bytes, { contentType: 'image/jpeg', cacheControl: '31536000' });
    if (error) throw error;
    const url = admin.storage.from(bucket).getPublicUrl(path).data.publicUrl;
    if (!(await saveUrl(ctx, startup.id, kind, url))) {
      await removeFile(admin, bucket, path);
      return jsonError(500, 'The picture could not be saved. Please try again.');
    }
    await removeFile(admin, bucket, ownImagePath(startup[column], bucket, startup.id));
    refresh(startup.slug);
    return Response.json({ url });
  } catch (err) {
    return handleRouteError('api/startups/images', err);
  }
}

export async function DELETE(req: Request, { params }: Params) {
  try {
    const { refused, ctx, startup } = await authorize(req, (await params).slug);
    if (refused) return refused;
    const kind = new URL(req.url).searchParams.get('kind');
    if (!isStartupImageKind(kind)) return jsonError(400, 'Say which picture to remove.');
    const { bucket, column } = STARTUP_IMAGES[kind];
    if (!(await saveUrl(ctx, startup.id, kind, null))) return jsonError(500, 'The picture could not be removed. Please try again.');
    await removeFile(await createSupabaseAdminClient(), bucket, ownImagePath(startup[column], bucket, startup.id));
    refresh(startup.slug);
    return Response.json({ url: null });
  } catch (err) {
    return handleRouteError('api/startups/images', err);
  }
}
