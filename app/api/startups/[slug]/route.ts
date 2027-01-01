import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { getProfileContext } from '@/lib/security/auth';
import { handleRouteError, isSameOrigin, jsonError } from '@/lib/security/http';
import { RATE_LIMITS, rateLimit, tooManyRequests } from '@/lib/security/rate-limit';
import { listStartupFiles, removeUserFiles } from '@/lib/storage/user-files';
import { createSupabaseAdminClient } from '@/lib/supabase/server';

const body = z.object({ name: z.string().max(300) });

/**
 * Permanently deletes a startup. Only its owner can, and only by typing its
 * name. Roles, applications, tasks and the rest go with it (ON DELETE CASCADE);
 * community posts stay with their authors. Files are not part of that cascade,
 * so they are removed here.
 */
export async function DELETE(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  if (!isSameOrigin(req)) return jsonError(403, 'Cross-site requests are not allowed.');
  try {
    const ctx = await getProfileContext();
    if (!ctx) return jsonError(401, 'Please sign in first.');
    const limit = await rateLimit(RATE_LIMITS.startupDelete, ctx.user.id);
    if (!limit.allowed) return tooManyRequests(limit);

    const { slug } = await params;
    const { data: startup } = await ctx.supabase.from('startups').select('id, slug, name, owner_id').eq('slug', slug).maybeSingle();
    if (!startup) return jsonError(404, 'Startup not found.');
    if (startup.owner_id !== ctx.profile.id) return jsonError(403, 'Only the owner can delete a startup.');
    const typed = body.safeParse(await req.json().catch(() => null));
    if (!typed.success || typed.data.name.trim() !== startup.name.trim()) return jsonError(400, 'Type the exact name of the startup to delete it.');

    // Look the files up first, but remove them only once the startup is really gone.
    const admin = await createSupabaseAdminClient();
    const { found, failed } = await listStartupFiles(admin, startup.id);
    const { data: gone, error } = await ctx.supabase.from('startups').delete().eq('id', startup.id).select('id');
    if (error) throw error;
    if (!gone?.length) return jsonError(403, 'Only the owner can delete a startup.');
    failed.push(...(await removeUserFiles(admin, found)));
    if (failed.length) console.error(`[startup-delete] files left in ${[...new Set(failed)].join(', ')} for deleted startup ${startup.id}`);

    for (const path of ['/', '/discover', '/opportunities', `/startup/${startup.slug}`, `/startup/${startup.slug}/journey`]) revalidatePath(path);
    revalidatePath('/(public)/opportunities/[id]', 'page');
    return Response.json({ ok: true });
  } catch (err) {
    return handleRouteError('api/startups/delete', err);
  }
}
