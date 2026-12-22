"use client";

import { Art } from "@/components/alloy/art";
import Link from "next/link";
import { OptimizedImage } from "@/components/shared/optimized-image";

interface FeedPost {
  id: string;
  type: string;
  content: string;
  likes_count: number;
  comments_count: number;
  created_at: string;
  author?: {
    name: string;
    avatar_url: string | null;
    headline: string | null;
  };
  startup?: {
    name: string;
    slug: string;
  } | null;
}

export default function HomeEcosystemFeed({ posts }: { posts: FeedPost[] }) {
  if (posts.length === 0) {
    return (
      <div className="glass-panel flex items-center gap-5 rounded-3xl p-5 md:p-7">
        <Art name="community" size={96} className="h-20 w-20 shrink-0 sm:h-24 sm:w-24" />
        <div>
          <h2 className="text-xl font-bold">Community</h2>
          <p className="mt-1 text-on-surface-variant">No updates yet. Yours can be the first one people see.</p>
          <Link href="/feed" className="mt-2 inline-flex min-h-11 items-center text-white underline underline-offset-4">
            Share an update
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="glass-panel p-4 md:p-6 rounded-2xl border border-white/10">
      <div className="flex items-center justify-between mb-5">
        <h2 className="text-xl font-bold">Community</h2>
        <Link href="/feed" className="inline-flex min-h-11 items-center text-sm text-on-surface-variant underline-offset-4 hover:text-white hover:underline">
          View all
        </Link>
      </div>
      <div className="space-y-4">
        {posts.slice(0, 5).map((post) => (
          <div key={post.id} className="p-4 bg-white/[0.02] border border-white/5 rounded-xl hover:bg-white/[0.04] transition-colors">
            <div className="flex items-center gap-3 mb-3">
              {post.author?.avatar_url ? (
                <OptimizedImage src={post.author.avatar_url} alt={`${post.author?.name || "Member"} avatar`} width={32} height={32} className="w-8 h-8 rounded-lg object-cover border border-white/10" />
              ) : (
                <div className="w-8 h-8 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-xs font-bold text-white">
                  {(post.author?.name || "U").substring(0, 2).toUpperCase()}
                </div>
              )}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-white">{post.author?.name}</span>
                  {post.startup && (
                    <span className="text-xs bg-white/5 text-on-surface-variant px-1.5 py-0.5 rounded font-medium">
                      {post.startup.name}
                    </span>
                  )}
                </div>
                <div className="text-xs text-on-surface-variant">
                  {post.author?.headline ? `${post.author.headline}, ` : ""}{new Date(post.created_at).toLocaleDateString()}
                </div>
              </div>
              <span className="bg-white/5 border border-white/10 rounded-full px-2 py-0.5 text-xs text-on-surface-variant">
                {post.type?.replace("_", " ")}
              </span>
            </div>
            <p className="text-sm text-on-surface line-clamp-2 leading-relaxed">{post.content}</p>
            <div className="flex items-center gap-4 mt-3 text-xs text-on-surface-variant">
              <span className="flex items-center gap-1">
                <span className="material-symbols-outlined text-[14px]">favorite</span>
                {post.likes_count || 0}
              </span>
              <span className="flex items-center gap-1">
                <span className="material-symbols-outlined text-[14px]">chat_bubble</span>
                {post.comments_count || 0}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
