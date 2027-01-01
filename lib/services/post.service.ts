import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { checkUpload, safeFileName, UPLOAD_RULES } from '@/lib/uploads';
import { analyticsService } from '@/lib/services/analytics.service';
import { isSameUpdate, toPublicUpdate } from '@/lib/startup/public-update';
import type { PostType } from '@/lib/types';

export const postService = {
  /**
   * Upload a feed image (public `post-media` bucket) or document (private
   * `post-attachments` bucket). `authUserId` is the signed-in user's auth id:
   * storage policies only allow writes inside that user's own folder.
   */
  async uploadAttachment(authUserId: string, file: File, type: 'media' | 'document') {
    const supabase = getSupabaseBrowserClient();
    const rule = type === 'media' ? UPLOAD_RULES.postMedia : UPLOAD_RULES.postAttachment;
    const problem = checkUpload(file, rule);
    if (problem) return { data: null, error: new Error(problem) };

    const bucket = type === 'media' ? 'post-media' : 'post-attachments';
    const path = `${authUserId}/${Date.now()}-${safeFileName(file.name)}`;

    const { error: storageError } = await supabase.storage
      .from(bucket)
      .upload(path, file, { contentType: file.type, cacheControl: '31536000' });

    if (storageError) return { data: null, error: storageError };

    return {
      data: {
        name: file.name,
        size: file.size,
        type: file.type,
        bucket,
        path,
        url: path, // kept for older readers of this field
      },
      error: null,
    };
  },

  /**
   * Create a new post with optional attachments
   */
  async createPost(payload: {
    author_id: string;
    startup_id?: string | null;
    content: string;
    type: PostType;
    media_urls?: string[];
    attachments?: any[];
  }) {
    const supabase = getSupabaseBrowserClient();
    const { data, error } = await supabase
      .from('posts')
      .insert({
        author_id: payload.author_id,
        startup_id: payload.startup_id,
        content: payload.content,
        type: payload.type,
        media_urls: payload.media_urls || [],
        attachments: payload.attachments || [],
      })
      .select()
      .single();

    return { data, error };
  },

  /**
   * Put a post on the startup's public page, where people without an account
   * can read it. `posts` stay visible to signed-in members only.
   */
  async publishToPublicPage(payload: { startup_id: string; author_id: string; content: string; type: PostType }) {
    const update = toPublicUpdate(payload.content);
    if (!update) return { error: new Error('Nothing to publish') };
    const { error } = await getSupabaseBrowserClient()
      .from('startup_updates')
      .insert({ startup_id: payload.startup_id, author_id: payload.author_id, update_type: payload.type, ...update });
    if (!error) analyticsService.track('update_published', { type: payload.type });
    return { error };
  },

  /** Take an update off the public page. The post in the community stays. */
  async removeFromPublicPage(updateId: string) {
    const { data, error } = await getSupabaseBrowserClient().from('startup_updates').delete().eq('id', updateId).select('id');
    return { error: error ?? (data?.length ? null : new Error('Update not found')) };
  },

  /**
   * Delete your own post, its files, and its copy on the startup's public page.
   * `publicCopyLeft` is true when the post is gone but the public copy isn't.
   */
  async deletePost(post: { id: string; author_id: string; startup_id: string | null; content: string | null; media_urls?: string[] | null; attachments?: { bucket?: string; path?: string }[] | null }) {
    const supabase = getSupabaseBrowserClient();
    const { data, error } = await supabase.from('posts').delete().eq('id', post.id).select('id');
    if (error || !data?.length) return { error: error ?? new Error('Post not found'), publicCopyLeft: false };

    const marker = '/post-media/';
    const media = (post.media_urls ?? []).map((u) => (u.includes(marker) ? decodeURIComponent(u.slice(u.indexOf(marker) + marker.length)) : u)).filter((p) => !p.startsWith('http'));
    const files = (post.attachments ?? []).filter((a) => a.bucket === 'post-attachments' && a.path).map((a) => a.path as string);
    // Storage rules only let people remove files from their own folder.
    await Promise.all([
      media.length ? supabase.storage.from('post-media').remove(media) : null,
      files.length ? supabase.storage.from('post-attachments').remove(files) : null,
    ]);

    let publicCopyLeft = false;
    if (post.startup_id && post.content) {
      const { data: updates, error: readError } = await supabase
        .from('startup_updates')
        .select('id, title, content')
        .eq('startup_id', post.startup_id)
        .eq('author_id', post.author_id);
      const copy = (updates ?? []).find((u) => isSameUpdate(u, post.content as string));
      publicCopyLeft = !!readError || (!!copy && !!(await this.removeFromPublicPage(copy.id)).error);
    }
    return { error: null, publicCopyLeft };
  },

  /** Delete your own comment. */
  async deleteComment(commentId: string) {
    const { data, error } = await getSupabaseBrowserClient().from('post_comments').delete().eq('id', commentId).select('id');
    return { error: error ?? (data?.length ? null : new Error('Comment not found')) };
  },

  /**
   * Get comments for a post
   */
  async getComments(postId: string) {
    const supabase = getSupabaseBrowserClient();
    const { data, error } = await supabase
      .from('post_comments')
      .select('*, author:profiles!post_comments_author_id_fkey(id, role, name, avatar_url, headline)')
      .eq('post_id', postId)
      .order('created_at', { ascending: true });
    return { data, error };
  },

  /**
   * Create a comment on a post
   */
  async createComment(payload: { post_id: string; author_id: string; content: string }) {
    const supabase = getSupabaseBrowserClient();
    const { data, error } = await supabase
      .from('post_comments')
      .insert({
        post_id: payload.post_id,
        author_id: payload.author_id,
        content: payload.content,
      })
      .select('*, author:profiles!post_comments_author_id_fkey(id, role, name, avatar_url, headline)')
      .single();
    return { data, error };
  },

  /**
   * Get trending startups based on recent post engagement
   */
  async getTrendingStartups(limit: number = 5) {
    const supabase = getSupabaseBrowserClient();
    // Since we don't have a complex algorithm in the DB yet, we'll fetch startups
    // sorted by the sum of likes and comments on their posts.
    // For simplicity, we query posts with a startup_id, group by startup, and sum engagement.
    // Alternatively, we can use an RPC if available. Since it might not be, we'll fetch recent posts and aggregate locally.
    const { data, error } = await supabase
      .from('posts')
      .select('likes_count, comments_count, startup:startups!posts_startup_id_fkey(id, name, slug, logo_url, industry)')
      .not('startup_id', 'is', null)
      .order('created_at', { ascending: false })
      .limit(100);

    if (error || !data) return { data: [], error };

    const engagementMap = new Map<string, { startup: any; score: number }>();
    
    data.forEach(post => {
      if (!post.startup) return;
      const startupObj = Array.isArray(post.startup) ? post.startup[0] : post.startup;
      if (!startupObj) return;
      
      const sId = startupObj.id;
      const score = (post.likes_count || 0) + (post.comments_count || 0);
      if (!engagementMap.has(sId)) {
        engagementMap.set(sId, { startup: startupObj, score: 0 });
      }
      engagementMap.get(sId)!.score += score;
    });

    const trending = Array.from(engagementMap.values())
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);

    return { data: trending, error: null };
  }
};
