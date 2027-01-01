"use client";

import { Icon } from "@/components/ui/icon";
import { Art } from "@/components/alloy/art";
import { AppHeader } from "@/components/layout/app-header";
import { useEffect, useState } from "react";
import { ShareButtons } from "@/components/share/share-buttons";
import { absoluteUrl } from "@/lib/share";
import { canBePublic, refreshPublicPage, toPublicUpdate } from "@/lib/startup/public-update";
import Link from "next/link";
import { profileService } from "@/lib/services/profile.service";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { Modal } from "@/components/shared/modal";
import { OptimizedImage } from "@/components/shared/optimized-image";
import { toast } from "@/components/shared/toast";
import { ReportButton } from "@/components/shared/report-button";
import { checkUpload, UPLOAD_RULES, POST_MEDIA_TYPES, POST_ATTACHMENT_TYPES } from "@/lib/uploads";

const FEED_PAGE_SIZE = 20;

/** Public URL for a feed image stored in the `post-media` bucket. */
function mediaUrl(path: string): string {
  if (path.startsWith("http")) return path;
  return getSupabaseBrowserClient().storage.from("post-media").getPublicUrl(path).data.publicUrl;
}

export default function FeedPage() {
  const [posts, setPosts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<any>(null);

  // Likes & Comments state
  const [likedPostIds, setLikedPostIds] = useState<Set<string>>(new Set());
  const [expandedComments, setExpandedComments] = useState<string | null>(null);
  const [comments, setComments] = useState<any[]>([]);
  const [newComment, setNewComment] = useState("");
  const [commenting, setCommenting] = useState(false);

  // Trending state
  const [trendingStartups, setTrendingStartups] = useState<any[]>([]);

  // Write a post
  const [showCreate, setShowCreate] = useState(false);
  const [newContent, setNewContent] = useState("");
  const [postType, setPostType] = useState<any>("general_update");
  const [posting, setPosting] = useState(false);
  /** The startup this person owns, when its page is public. */
  const [publicStartup, setPublicStartup] = useState<{ id: string; slug: string; name: string } | null>(null);
  const [showPublicly, setShowPublicly] = useState(true);
  /** Set after an update goes on the public page: what to share. */
  const [justPublished, setJustPublished] = useState<string | null>(null);
  const [mediaFiles, setMediaFiles] = useState<File[]>([]);
  const [docFiles, setDocFiles] = useState<File[]>([]);

  const [hasMorePosts, setHasMorePosts] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [likePending, setLikePending] = useState<Set<string>>(new Set());

  // Loads one page of posts plus the current user's likes for just those posts.
  const fetchPostsPage = async (offset: number, prof: any) => {
    const supabase = getSupabaseBrowserClient();
    const { data, error: postsError } = await supabase
      .from("posts")
      .select("*, author:profiles!posts_author_id_fkey(*), startup:startups!posts_startup_id_fkey(name, slug)")
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(offset, offset + FEED_PAGE_SIZE - 1);
    if (postsError) throw postsError;

    const page = data || [];
    let liked: string[] = [];
    if (prof && page.length > 0) {
      const { data: likes } = await supabase
        .from("post_likes")
        .select("post_id")
        .eq("user_id", prof.id)
        .in("post_id", page.map((p) => p.id));
      liked = (likes || []).map((l) => l.post_id);
    }
    return { page, liked };
  };

  const loadData = async () => {
    try {
      const { data: prof } = await profileService.getCurrentProfile();
      setProfile(prof);
      if (prof) {
        const { data: owned } = await getSupabaseBrowserClient()
          .from("startup_members")
          .select("startup:startups!inner(id, slug, name, visibility, status)")
          .eq("user_id", prof.id)
          .eq("role", "owner")
          .limit(1)
          .maybeSingle();
        const s = owned?.startup as any;
        setPublicStartup(s?.visibility === "public" && s?.status === "active" ? { id: s.id, slug: s.slug, name: s.name } : null);
      }

      try {
        const { page, liked } = await fetchPostsPage(0, prof);
        setPosts(page);
        setLikedPostIds(new Set(liked));
        setHasMorePosts(page.length === FEED_PAGE_SIZE);
      } catch (e) {
        console.error(e);
        toast.error("Couldn't load the feed. Please refresh to try again.");
      }

      // Trending startups: same ranking as /home, so the two pages agree.
      // Falls back to recent post engagement when no rankings exist yet.
      const { startupService } = await import('@/lib/services/startup.service');
      const { data: ranked } = await startupService.getTrendingStartups({ pageSize: 5 });
      let trending = (ranked || [])
        .map((t: any) => ({ startup: Array.isArray(t.startup) ? t.startup[0] : t.startup, score: t.score ?? 0 }))
        .filter((t: any) => t.startup);
      if (trending.length === 0) {
        const { postService } = await import('@/lib/services/post.service');
        const { data: byPosts } = await postService.getTrendingStartups(5);
        trending = byPosts || [];
      }
      setTrendingStartups(trending);

    } catch (e) { console.error(e); } finally { setLoading(false); }
  };

  const loadMorePosts = async () => {
    if (loadingMore) return;
    setLoadingMore(true);
    try {
      const { page, liked } = await fetchPostsPage(posts.length, profile);
      setPosts((prev) => {
        const seen = new Set(prev.map((p) => p.id));
        return [...prev, ...page.filter((p) => !seen.has(p.id))];
      });
      setLikedPostIds((prev) => new Set([...prev, ...liked]));
      setHasMorePosts(page.length === FEED_PAGE_SIZE);
    } catch (e) {
      console.error(e);
      toast.error("Couldn't load more posts. Please try again.");
    } finally {
      setLoadingMore(false);
    }
  };

  useEffect(() => { loadData(); }, []);

  // "Post an update" links elsewhere open the form straight away.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).has("write")) setShowCreate(true);
  }, []);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files) return;
    const files = Array.from(e.target.files);
    e.target.value = "";
    const mFiles: File[] = [];
    const dFiles: File[] = [];
    for (const f of files) {
      const isImage = f.type.startsWith('image/');
      const problem = checkUpload(f, isImage ? UPLOAD_RULES.postMedia : UPLOAD_RULES.postAttachment);
      if (problem) {
        toast.error(problem);
        continue;
      }
      (isImage ? mFiles : dFiles).push(f);
    }
    setMediaFiles(prev => [...prev, ...mFiles]);
    setDocFiles(prev => [...prev, ...dFiles]);
  };

  const handlePost = async () => {
    if (!profile || (!newContent.trim() && mediaFiles.length === 0 && docFiles.length === 0)) return;
    setPosting(true);
    try {
      const supabase = getSupabaseBrowserClient();
      const { postService } = await import('@/lib/services/post.service');
      
      // limit(1): a founder who owns several startups would otherwise make
      // maybeSingle() fail and the post would silently lose its startup link.
      const { data: userStartups } = await supabase.from("startup_members").select("startup_id").eq("user_id", profile.id).eq("role", "owner").limit(1).maybeSingle();

      const mediaUrls: string[] = [];
      const attachments: any[] = [];

      // Stop if any upload fails, rather than publishing a post that is
      // silently missing the files the user attached.
      for (const file of mediaFiles) {
        const { data, error: uploadError } = await postService.uploadAttachment(profile.user_id, file, 'media');
        if (uploadError || !data) {
          toast.error(`Couldn't upload "${file.name}". Your post was not published.`);
          return;
        }
        mediaUrls.push(data.url);
      }

      for (const file of docFiles) {
        const { data, error: uploadError } = await postService.uploadAttachment(profile.user_id, file, 'document');
        if (uploadError || !data) {
          toast.error(`Couldn't upload "${file.name}". Your post was not published.`);
          return;
        }
        attachments.push(data);
      }

      const { error: postErr } = await postService.createPost({
        author_id: profile.id,
        startup_id: userStartups?.startup_id || null,
        content: newContent,
        type: postType,
        media_urls: mediaUrls,
        attachments: attachments,
      });

      if (postErr) {
        toast.error("Failed to publish post. Please try again.");
        return;
      }

      // The post is saved. If the public copy fails, say so instead of claiming it is out there.
      const goesPublic = !!publicStartup && showPublicly && canBePublic(postType) && !!newContent.trim();
      if (goesPublic) {
        const { error: publicErr } = await postService.publishToPublicPage({
          startup_id: publicStartup.id,
          author_id: profile.id,
          content: newContent,
          type: postType,
        });
        if (publicErr) {
          toast.error("Posted to the community. Your public page didn't update.");
        } else {
          await refreshPublicPage(publicStartup.slug);
          setJustPublished(toPublicUpdate(newContent)?.title ?? "");
        }
      } else {
        toast.success("Posted. Only signed-in members can see it.");
      }
      setShowCreate(false); setNewContent(""); setMediaFiles([]); setDocFiles([]); setPostType("general_update");
      await loadData();
    } catch (e) {
      console.error(e);
      toast.error("Unable to publish post right now.");
    } finally { setPosting(false); }
  };

  const handleDownloadAttachment = async (doc: any) => {
    try {
      const supabase = getSupabaseBrowserClient();
      const filePath = doc.path || doc.url;
      if (!filePath) {
        toast.error("Attachment file path is unavailable.");
        return;
      }
      if (typeof filePath === "string" && filePath.startsWith("http")) {
        window.open(filePath, "_blank", "noopener,noreferrer");
        return;
      }
      const { data, error } = await supabase.storage
        .from(doc.bucket || "documents")
        .createSignedUrl(filePath, 60);
      if (error || !data?.signedUrl) {
        toast.error("Unable to download attachment.");
        return;
      }
      window.open(data.signedUrl, "_blank", "noopener,noreferrer");
    } catch {
      toast.error("Failed to download attachment.");
    }
  };

  const handleSharePost = async (post: any) => {
    const shareUrl = `${window.location.origin}/feed#${post.id}`;
    try {
      if (navigator.share) {
        await navigator.share({
          title: `${post.author?.name || "AlloySphere"} update`,
          text: post.content?.slice(0, 120) || "Check out this update on AlloySphere",
          url: shareUrl,
        });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(shareUrl);
        toast.success("Post link copied to clipboard.");
      }
    } catch {
      // User cancelled native share or clipboard unavailable
    }
  };

  const handleLike = async (postId: string) => {
    // Ignore repeat taps while a like or unlike is still being saved.
    if (!profile || likePending.has(postId)) return;
    const supabase = getSupabaseBrowserClient();
    const isLiked = likedPostIds.has(postId);
    setLikePending((prev) => new Set(prev).add(postId));

    try {
      if (isLiked) {
        const { error } = await supabase.from("post_likes").delete().eq("post_id", postId).eq("user_id", profile.id);
        if (error) throw error;
        setLikedPostIds(prev => { const next = new Set(prev); next.delete(postId); return next; });
        setPosts(prev => prev.map(p => p.id === postId ? { ...p, likes_count: Math.max(0, (p.likes_count || 1) - 1) } : p));
      } else {
        const { error } = await supabase.from("post_likes").insert({ post_id: postId, user_id: profile.id });
        // 23505 = already liked (for example from another tab): treat as liked.
        if (error && error.code !== "23505") throw error;
        setLikedPostIds(prev => { const next = new Set(prev); next.add(postId); return next; });
        if (!error) {
          setPosts(prev => prev.map(p => p.id === postId ? { ...p, likes_count: (p.likes_count || 0) + 1 } : p));
        }
      }
    } catch (e) {
      console.error(e);
      toast.error("Couldn't save your like. Please try again.");
    } finally {
      setLikePending((prev) => { const next = new Set(prev); next.delete(postId); return next; });
    }
  };

  const handleDeletePost = async (post: any) => {
    if (!confirm("Delete this post? Its comments and files are deleted too.")) return;
    const { postService } = await import('@/lib/services/post.service');
    const { error, publicCopyLeft } = await postService.deletePost({ ...post, author_id: profile.id });
    if (error) {
      toast.error("Couldn't delete the post. Please try again.");
      return;
    }
    setPosts((prev) => prev.filter((p) => p.id !== post.id));
    if (post.startup?.slug) void refreshPublicPage(post.startup.slug);
    if (publicCopyLeft) toast.error("Post deleted. Its copy is still on your public page, where you can remove it.");
    else toast.success("Post deleted.");
  };

  const handleDeleteComment = async (commentId: string, postId: string) => {
    if (!confirm("Delete this comment?")) return;
    const { postService } = await import('@/lib/services/post.service');
    const { error } = await postService.deleteComment(commentId);
    if (error) {
      toast.error("Couldn't delete the comment. Please try again.");
      return;
    }
    setComments((prev) => prev.filter((c) => c.id !== commentId));
    setPosts((prev) => prev.map((p) => (p.id === postId ? { ...p, comments_count: Math.max(0, (p.comments_count || 1) - 1) } : p)));
  };

  const toggleComments = async (postId: string) => {
    if (expandedComments === postId) {
      setExpandedComments(null);
      return;
    }
    setExpandedComments(postId);
    setComments([]);
    const { postService } = await import('@/lib/services/post.service');
    const { data, error } = await postService.getComments(postId);
    if (error) toast.error("Couldn't load comments.");
    setComments(data || []);
  };

  const submitComment = async (postId: string) => {
    if (!profile || !newComment.trim() || commenting) return;
    setCommenting(true);
    try {
      const { postService } = await import('@/lib/services/post.service');
      const { data } = await postService.createComment({
        post_id: postId,
        author_id: profile.id,
        content: newComment.trim()
      });
      if (data) {
        setComments(prev => [...prev, data]);
        setNewComment("");
        setPosts(prev => prev.map(p => p.id === postId ? { ...p, comments_count: (p.comments_count || 0) + 1 } : p));
      } else {
        toast.error("Couldn't post your comment. Please try again.");
      }
    } catch (e) {
      console.error(e);
      toast.error("Couldn't post your comment. Please try again.");
    } finally {
      setCommenting(false);
    }
  };

  if (loading) return <div className="flex items-center justify-center py-20"><div className="w-8 h-8 border-2 border-white/20 border-t-white rounded-full animate-spin" /></div>;

  return (
    <div className="w-full animate-in fade-in pb-12">
      <AppHeader title="Community" lead="Progress, milestones and news from startups on AlloySphere." art="community">
        <button onClick={() => setShowCreate(true)}
          className="px-5 py-2 bg-primary text-on-primary rounded-xl font-semibold text-sm hover:bg-primary/90 transition-all flex items-center gap-2">
          <Icon name="add" className="text-[18px]" /> Write a post
        </button>
      </AppHeader>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Main Feed Column */}
        <div className="lg:col-span-8 space-y-6">
          {posts.length > 0 ? posts.map((post) => {
            const isLiked = likedPostIds.has(post.id);
            const isCommentsExpanded = expandedComments === post.id;
            
            return (
              <div key={post.id} className="glass-panel p-6 rounded-2xl border border-white/10 holographic-lift">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <Link href={`/${post.author?.role === 'investor' ? 'investor' : post.author?.role === 'talent' ? 'talent' : 'profile'}/${post.author?.id}`}>
                      {post.author?.avatar_url ? (
                        <OptimizedImage src={post.author.avatar_url} alt={`${post.author?.name || "Member"} avatar`} width={40} height={40} className="h-11 w-11 rounded-full object-cover transition-colors" />
                      ) : (
                        <div className="flex h-11 w-11 items-center justify-center rounded-full bg-graphite text-sm font-bold text-cloud transition-colors">
                          {(post.author?.name || "U").substring(0, 2).toUpperCase()}
                        </div>
                      )}
                    </Link>
                    <div>
                      <div className="flex items-center gap-2">
                        <Link href={`/${post.author?.role === 'investor' ? 'investor' : post.author?.role === 'talent' ? 'talent' : 'profile'}/${post.author?.id}`} className="text-base font-bold text-white hover:underline">
                          {post.author?.name}
                        </Link>
                        {post.startup && (
                          <Link href={`/startup/${post.startup.slug}`} className="text-[15px] text-on-surface-variant hover:text-white hover:underline">
                            {post.startup.name}
                          </Link>
                        )}
                      </div>
                      <div className="text-xs text-on-surface-variant">{post.type.replace("_", " ").replace(/^./, (c: string) => c.toUpperCase())}, {new Date(post.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</div>
                    </div>
                  </div>
                </div>

                {post.content && (
                  <p className="mb-4 max-w-[44rem] whitespace-pre-wrap text-[17px] leading-relaxed text-white">{post.content}</p>
                )}

                {/* Media Carousel */}
                {post.media_urls && post.media_urls.length > 0 && (
                  <div className="flex gap-2 overflow-x-auto pb-4 custom-scrollbar mb-4">
                    {post.media_urls.map((url: string, i: number) => (
                      <OptimizedImage key={i} src={mediaUrl(url)} alt={`${post.author?.name || "Post"} attachment ${i + 1}`} width={320} height={192} className="h-48 w-auto rounded-xl object-cover border border-white/10 flex-shrink-0" />
                    ))}
                  </div>
                )}

                {/* Attachments */}
                {post.attachments && post.attachments.length > 0 && (
                  <div className="flex flex-col gap-2 mb-4">
                    {post.attachments.map((doc: any, i: number) => (
                      <div key={i} className="flex items-center justify-between p-3 bg-white/5 border border-white/10 rounded-xl">
                        <div className="flex items-center gap-3">
                          <Icon name="description" className="text-primary text-2xl" />
                          <div>
                            <div className="text-sm font-semibold text-white">{doc.name}</div>
                            <div className="text-xs text-on-surface-variant">{(doc.size / 1024 / 1024).toFixed(2)} MB</div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDownloadAttachment(doc)}
                          className="text-xs font-semibold px-3 py-1.5 bg-primary text-on-primary rounded-lg hover:bg-primary/90 transition-colors shrink-0"
                        >
                          Download
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex items-center gap-6 pt-4 border-t border-white/5">
                  <button onClick={() => handleLike(post.id)} className={`flex items-center gap-2 text-sm transition-colors group ${isLiked ? 'text-red-400' : 'text-on-surface-variant hover:text-white'}`}>
                    <Icon name="favorite" filled={isLiked} className="text-[20px]" />
                    <span>{post.likes_count || 0}</span>
                  </button>
                  <button onClick={() => toggleComments(post.id)} className={`flex items-center gap-2 text-sm transition-colors ${isCommentsExpanded ? 'text-primary' : 'text-on-surface-variant hover:text-white'}`}>
                    <Icon name="chat_bubble" filled={isCommentsExpanded} className="text-[20px]" />
                    <span>{post.comments_count || 0}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSharePost(post)}
                    aria-label="Share post"
                    className="flex items-center gap-2 text-sm text-on-surface-variant hover:text-white transition-colors ml-auto"
                  >
                    <Icon name="share" className="text-[20px]" />
                  </button>
                  {post.author?.id && post.author.id === profile?.id && (
                    <button type="button" onClick={() => handleDeletePost(post)} className="text-sm font-medium text-red-400 hover:underline">
                      Delete
                    </button>
                  )}
                  {post.author?.id && post.author.id !== profile?.id && (
                    <ReportButton kind="post" id={post.id} what="this post" className="text-sm font-medium text-on-surface-variant hover:text-white hover:underline" />
                  )}
                </div>

                {/* Expandable Comments Section */}
                {isCommentsExpanded && (
                  <div className="mt-4 pt-4 border-t border-white/5 animate-in slide-in-from-top-2">
                    <div className="space-y-4 mb-4 max-h-[300px] overflow-y-auto custom-scrollbar pr-2">
                      {comments.length > 0 ? comments.map((comment) => (
                        <div key={comment.id} className="flex gap-3">
                          <Link href={`/${comment.author?.role === 'investor' ? 'investor' : comment.author?.role === 'talent' ? 'talent' : 'profile'}/${comment.author?.id}`}>
                            {comment.author?.avatar_url ? (
                              <OptimizedImage src={comment.author.avatar_url} alt={`${comment.author?.name || "Commenter"} avatar`} width={32} height={32} className="w-8 h-8 rounded-lg object-cover border border-white/10 shrink-0 hover:border-white/30 transition-colors" />
                            ) : (
                              <div className="w-8 h-8 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-xs font-bold text-white shrink-0 hover:border-white/30 transition-colors">
                                {(comment.author?.name || "U").substring(0, 2).toUpperCase()}
                              </div>
                            )}
                          </Link>
                          <div className="flex-1 bg-surface-container-high/50 rounded-xl p-3 border border-white/5">
                            <div className="flex items-center justify-between mb-1">
                              <Link href={`/${comment.author?.role === 'investor' ? 'investor' : comment.author?.role === 'talent' ? 'talent' : 'profile'}/${comment.author?.id}`} className="text-sm font-bold text-white hover:underline">
                                {comment.author?.name}
                              </Link>
                              <span className="text-xs text-on-surface-variant">{new Date(comment.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</span>
                            </div>
                            <p className="text-sm text-on-surface-variant whitespace-pre-wrap">{comment.content}</p>
                            {comment.author_id === profile?.id && (
                              <button type="button" onClick={() => handleDeleteComment(comment.id, post.id)} className="mt-1 text-xs font-medium text-red-400 hover:underline">
                                Delete
                              </button>
                            )}
                            {comment.author_id !== profile?.id && (
                              <ReportButton kind="comment" id={comment.id} what="this comment" className="mt-1 inline-block text-xs font-medium text-on-surface-variant hover:text-white hover:underline" />
                            )}
                          </div>
                        </div>
                      )) : (
                        <div className="text-sm text-on-surface-variant text-center py-4">No comments yet. Start the conversation!</div>
                      )}
                    </div>
                    
                    <div className="flex gap-3 items-center">
                      <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center text-xs font-bold text-white shrink-0">
                        {(profile?.name || "U").substring(0, 2).toUpperCase()}
                      </div>
                      <input 
                        type="text" 
                        value={newComment} 
                        onChange={(e) => setNewComment(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && submitComment(post.id)}
                        placeholder="Write a comment..."
                        className="flex-1 bg-surface-container-high border border-white/10 rounded-xl px-4 py-2 text-sm text-white focus:outline-none focus:border-white/30"
                      />
                      <button 
                        onClick={() => submitComment(post.id)}
                        disabled={!newComment.trim() || commenting}
                        className="w-9 h-9 rounded-xl bg-primary text-on-primary flex items-center justify-center disabled:opacity-50 hover:bg-primary/90 transition-colors shrink-0"
                      >
                        <Icon name="send" className="text-[18px]" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          }) : (
            <div className="glass-panel p-12 rounded-2xl border border-white/10 text-center">
              <Art name="community" size={112} className="mx-auto mb-4" />
              <h3 className="text-lg font-bold text-white mb-2">No posts yet</h3>
              <p className="text-sm text-on-surface-variant">Be the first to share an update with the community.</p>
            </div>
          )}

          {hasMorePosts && (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={loadMorePosts}
                disabled={loadingMore}
                className="px-5 py-2 text-sm font-semibold text-white bg-white/5 border border-white/10 rounded-lg hover:bg-white/10 transition-all disabled:opacity-50"
              >
                {loadingMore ? "Loading..." : "Load more posts"}
              </button>
            </div>
          )}
        </div>

        {/* Sidebar Column */}
        <div className="lg:col-span-4 space-y-6 hidden lg:block">
          {/* Trending Startups Widget */}
          <div className="glass-panel p-6 rounded-2xl border border-white/10">
            <h3 className="text-base font-bold text-on-surface mb-4">
              Startups to follow
            </h3>
            
            {trendingStartups.length > 0 ? (
              <div className="space-y-4">
                {trendingStartups.map((item, idx) => (
                  <Link href={`/startup/${item.startup.slug}`} key={item.startup.id ?? idx} className="flex gap-3 group">
                    <div className="w-10 h-10 rounded-lg bg-graphite flex items-center justify-center text-lg font-bold text-cloud shrink-0">
                      {item.startup.logo_url ? (
                        <OptimizedImage src={item.startup.logo_url} alt={`${item.startup.name} logo`} width={40} height={40} className="w-full h-full rounded-xl object-cover" />
                      ) : (
                        item.startup.name.substring(0, 1).toUpperCase()
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-bold text-white truncate underline-offset-4 group-hover:underline">{item.startup.name}</div>
                      <div className="text-xs text-on-surface-variant flex items-center gap-2">
                        <span className="truncate">{item.startup.industry}</span>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="text-sm text-on-surface-variant text-center py-4">No startups yet.</div>
            )}
            
            <Link href="/discover" className="mt-4 w-full py-2 border border-white/10 rounded-lg text-sm text-white hover:bg-white/5 transition-colors text-center block">
              See all startups
            </Link>
          </div>
        </div>
      </div>

      <Modal open={showCreate} onClose={() => setShowCreate(false)} title="Write a post" size="lg">
        <div className="space-y-4">
          <div className="flex gap-4 mb-2">
            <select value={postType} onChange={(e) => setPostType(e.target.value as any)}
              className="bg-surface-container-high border border-white/10 rounded-xl p-2 text-sm text-white focus:outline-none">
              <option value="general_update">General update</option>
              <option value="product_launch">Product launch</option>
              <option value="milestone">Milestone</option>
              <option value="funding_update">Funding update</option>
              <option value="team_update">Team update</option>
              <option value="investor_update">Investor update</option>
              <option value="document_share">Document share</option>
              <option value="media_gallery">Media gallery</option>
            </select>
          </div>
          <textarea value={newContent} onChange={(e) => setNewContent(e.target.value)}
            className="w-full bg-surface-container-high border border-white/10 rounded-xl p-4 text-base text-white focus:outline-none min-h-[150px] resize-none" placeholder="What's new with you or your startup?" />
          
          {/* File Upload Area */}
          <div className="border-2 border-dashed border-white/20 rounded-xl p-6 text-center hover:bg-white/5 transition-colors cursor-pointer relative">
            <input type="file" multiple accept={[...POST_MEDIA_TYPES, ...POST_ATTACHMENT_TYPES].join(",")} className="absolute inset-0 opacity-0 cursor-pointer" onChange={handleFileUpload} />
            <Icon name="cloud_upload" className="text-3xl text-on-surface-variant mb-2 block" />
            <p className="text-sm text-white font-semibold">Click or drag files to upload</p>
            <p className="text-xs text-on-surface-variant mt-1">Images up to 10 MB (JPG, PNG, WebP, GIF). Documents up to 20 MB (PDF, Word, PowerPoint, Excel, TXT, CSV).</p>
          </div>

          {/* Uploaded Files Preview */}
          {(mediaFiles.length > 0 || docFiles.length > 0) && (
            <div className="flex flex-wrap gap-2">
              {mediaFiles.map((f, i) => (
                <div key={i} className="px-3 py-1 bg-white/10 rounded-full text-xs text-white flex items-center gap-2">
                  <Icon name="image" className="text-[14px]" /> {f.name}
                </div>
              ))}
              {docFiles.map((f, i) => (
                <div key={i} className="px-3 py-1 bg-white/10 rounded-full text-xs text-white flex items-center gap-2">
                  <Icon name="description" className="text-[14px]" /> {f.name}
                </div>
              ))}
            </div>
          )}

          {publicStartup &&
            (canBePublic(postType) ? (
              <label className="flex items-start gap-3 text-[15px] leading-snug">
                <input type="checkbox" checked={showPublicly} onChange={(e) => setShowPublicly(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0" />
                <span>
                  Show the text on {publicStartup.name}&apos;s public page
                  <span className="mt-0.5 block text-sm text-on-surface-variant">Anyone with the link can read it without an account. Files stay with signed-in members.</span>
                </span>
              </label>
            ) : (
              <p className="text-sm text-on-surface-variant">Only signed-in members can see this type of post.</p>
            ))}

          <div className="flex justify-end gap-3 pt-4 border-t border-white/5">
            <button onClick={() => setShowCreate(false)} className="px-4 py-2 text-sm text-on-surface-variant hover:text-white">Cancel</button>
            <button onClick={handlePost} disabled={(!newContent.trim() && mediaFiles.length === 0 && docFiles.length === 0) || posting}
              className="px-6 py-2 bg-primary text-on-primary rounded-xl text-sm font-semibold hover:bg-primary/90 disabled:opacity-50 flex items-center gap-2">
              {posting ? "Posting..." : "Post"} <Icon name="send" className="text-[16px]" />
            </button>
          </div>
        </div>
      </Modal>

      <Modal open={justPublished !== null && !!publicStartup} onClose={() => setJustPublished(null)} title="Your update is public" size="md">
        {publicStartup && (
          <div className="space-y-5">
            <p className="text-on-surface-variant">
              Send the page to people who might help you build {publicStartup.name}. They can read it without an account.
            </p>
            <ShareButtons
              url={absoluteUrl(`/startup/${publicStartup.slug}`)}
              text={`${publicStartup.name} update: ${justPublished}`}
              subject={`${publicStartup.name}: ${justPublished}`}
            />
            <Link href={`/startup/${publicStartup.slug}`} className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">
              See your page
            </Link>
          </div>
        )}
      </Modal>
    </div>
  );
}
