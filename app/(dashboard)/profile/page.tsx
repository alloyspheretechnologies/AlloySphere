"use client";

import { stageName } from "@/lib/stage";
import { ProfileTop, quietButton } from "@/components/profile/profile-top";
import { ResumeCard } from "@/components/profile/resume";
import { Icon } from "@/components/ui/icon";
import { Art } from "@/components/alloy/art";
import { useEffect, useState } from "react";
import Link from "next/link";
import { profileService } from "@/lib/services/profile.service";
import { applicationService } from "@/lib/services/application.service";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { linkHref } from "@/lib/links";

export default function ProfilePage() {
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [applications, setApplications] = useState<any[]>([]);
  const [posts, setPosts] = useState<any[]>([]);
  const [startups, setStartups] = useState<any[]>([]);

  const loadData = async () => {
    try {
      const { data: prof } = await profileService.getCurrentProfile();
      if (!prof) return;
      setProfile(prof);

      const supabase = getSupabaseBrowserClient();

      // Load applications
      const { data: apps } = await applicationService.getMyApplications(prof.id, { pageSize: 5 });
      setApplications(apps || []);

      // Load recent posts
      const { data: userPosts } = await supabase
        .from("posts")
        .select("*, startup:startups!posts_startup_id_fkey(name, slug)")
        .eq("author_id", prof.id)
        .order("created_at", { ascending: false })
        .limit(5);
      setPosts(userPosts || []);

      // Load startups (founded or member)
      const { data: memberOf } = await supabase
        .from("startup_members")
        .select("startup:startups(*)")
        .eq("user_id", prof.id)
        .eq("status", "active");
      setStartups(memberOf?.map((m: any) => m.startup).filter(Boolean) || []);

    } catch (e) { console.error(e); } finally { setLoading(false); }
  };

  useEffect(() => { loadData(); }, []);

  if (loading) return (
    <div className="flex items-center justify-center py-20">
      <div className="w-8 h-8 border-2 border-white/20 border-t-white rounded-full animate-spin" />
    </div>
  );

  if (!profile) return (
    <div className="glass-panel p-12 rounded-2xl border border-white/10 text-center max-w-lg mx-auto">
      <Art name="profile" size={112} className="mx-auto mb-4" />
      <h2 className="text-xl font-bold text-white mb-2">Profile not found</h2>
      <p className="text-sm text-on-surface-variant">Please sign in to view your profile.</p>
    </div>
  );

  const statusConfig: Record<string, { bg: string; text: string }> = {
    applied: { bg: "bg-white/5", text: "text-on-surface-variant" },
    reviewing: { bg: "bg-white/15", text: "text-white" },
    interview: { bg: "bg-sunshine", text: "text-graphite" },
    accepted: { bg: "bg-graphite", text: "text-cloud" },
    rejected: { bg: "bg-red-500/20", text: "text-red-400" },
    withdrawn: { bg: "bg-white/5", text: "text-on-surface-variant" },
  };

  return (
    <div className="w-full animate-in fade-in pb-12">
      <ProfileTop
        role={profile.role}
        name={profile.name}
        avatarUrl={profile.avatar_url}
        headline={profile.headline || <span className="inline-block first-letter:uppercase">{profile.role}</span>}
        meta={profile.location}
      >
        <Link href="/settings" className={quietButton}>
          Edit profile
        </Link>
      </ProfileTop>
      {profile.bio && <p className="mb-8 max-w-[44rem] text-lg leading-relaxed">{profile.bio}</p>}

      {/* Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mt-6">
        {/* Left Column */}
        <div className="lg:col-span-2 flex flex-col gap-6">
          {/* Skills */}
          {profile.skills && profile.skills.length > 0 && (
            <div className="glass-panel p-6 rounded-2xl border border-white/10">
              <h3 className="text-base font-bold text-white mb-4">
                Skills
              </h3>
              <div className="flex flex-wrap gap-2">
                {profile.skills.map((skill: string) => (
                  <span key={skill} className="bg-white/5 text-on-surface px-3 py-1.5 rounded-lg text-xs font-medium border border-white/5 hover:border-white/10 transition-colors">
                    {skill}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Recent Activity / Posts */}
          <div className="glass-panel p-6 rounded-2xl border border-white/10">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-white">
                Recent activity
              </h3>
              <Link href="/feed" className="text-xs text-on-surface-variant hover:text-white transition-colors">
                View all
              </Link>
            </div>
            {posts.length > 0 ? (
              <div>
                {posts.map((post: any) => (
                  <div key={post.id} className="border-t border-white/15 py-4 first:border-t-0 first:pt-0">
                    <div className="flex items-center gap-2 mb-2">
                      <span className="inline-block text-xs font-semibold text-white first-letter:uppercase">
                        {post.type?.replace("_", " ")}
                      </span>
                      <span className="text-xs text-on-surface-variant">
                        {new Date(post.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                      </span>
                    </div>
                    <p className="line-clamp-3 text-base text-on-surface">{post.content}</p>
                    <div className="flex items-center gap-4 mt-3 text-xs text-on-surface-variant">
                      <span className="flex items-center gap-1">
                        <Icon name="favorite" className="text-[14px]" />
                        {post.likes_count || 0}
                      </span>
                      <span className="flex items-center gap-1">
                        <Icon name="chat_bubble" className="text-[14px]" />
                        {post.comments_count || 0}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8">
                <Icon name="edit_note" className="text-[36px] text-on-surface-variant/30 mb-2 block" />
                <p className="text-sm text-on-surface-variant">No posts yet. Share your first update in the community feed.</p>
              </div>
            )}
          </div>

          {/* Applications (for talent) */}
          {profile.role === "talent" && applications.length > 0 && (
            <div className="glass-panel p-6 rounded-2xl border border-white/10">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-base font-bold text-white">
                  Recent applications
                </h3>
                <Link href="/applications" className="text-xs text-on-surface-variant hover:text-white transition-colors">
                  View all
                </Link>
              </div>
              <div>
                {applications.slice(0, 4).map((app: any) => {
                  const cfg = statusConfig[app.status] || statusConfig.applied;
                  return (
                    <div key={app.id} className="flex items-center justify-between gap-4 border-t border-white/15 py-3 first:border-t-0">
                      <div>
                        <div className="text-sm font-medium text-white">{app.opportunity_title}</div>
                        <div className="text-xs text-on-surface-variant">{app.startup_name}, {new Date(app.applied_at || app.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</div>
                      </div>
                      <span className={`text-xs  px-2 py-0.5 rounded font-bold ${cfg.bg} ${cfg.text}`}>
                        {app.status}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Right Column */}
        <div className="flex flex-col gap-6">
          {profile.role === "talent" && (
            <ResumeCard profile={profile} onChange={(resume_url) => setProfile({ ...profile, resume_url })} />
          )}

          {/* Social Links */}
          {(profile.linkedin_url || profile.github_url || profile.portfolio_url) && (
            <div className="glass-panel p-6 rounded-2xl border border-white/10">
              <h3 className="text-base font-bold text-white mb-4">
                Links
              </h3>
              <div>
                {profile.portfolio_url && (
                  <a href={linkHref(profile.portfolio_url)} target="_blank" rel="noopener noreferrer"
                    className="flex items-center gap-3 border-t border-white/15 py-3 first:border-t-0 group">
                    <Icon name="language" className="text-on-surface-variant group-hover:text-white text-[20px]" />
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium text-white truncate">Portfolio</div>
                      <div className="text-xs text-on-surface-variant truncate">{profile.portfolio_url}</div>
                    </div>
                    <Icon name="open_in_new" className="text-on-surface-variant/50 text-[16px]" />
                  </a>
                )}
                {profile.linkedin_url && (
                  <a href={linkHref(profile.linkedin_url)} target="_blank" rel="noopener noreferrer"
                    className="flex items-center gap-3 border-t border-white/15 py-3 first:border-t-0 group">
                    <Icon name="link" className="text-on-surface-variant group-hover:text-white text-[20px]" />
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium text-white truncate">LinkedIn</div>
                      <div className="text-xs text-on-surface-variant truncate">{profile.linkedin_url}</div>
                    </div>
                    <Icon name="open_in_new" className="text-on-surface-variant/50 text-[16px]" />
                  </a>
                )}
                {profile.github_url && (
                  <a href={linkHref(profile.github_url)} target="_blank" rel="noopener noreferrer"
                    className="flex items-center gap-3 border-t border-white/15 py-3 first:border-t-0 group">
                    <Icon name="code" className="text-on-surface-variant group-hover:text-white text-[20px]" />
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium text-white truncate">GitHub</div>
                      <div className="text-xs text-on-surface-variant truncate">{profile.github_url}</div>
                    </div>
                    <Icon name="open_in_new" className="text-on-surface-variant/50 text-[16px]" />
                  </a>
                )}
              </div>
            </div>
          )}

          {/* Startups */}
          {startups.length > 0 && (
            <div className="glass-panel p-6 rounded-2xl border border-white/10">
              <h3 className="text-base font-bold text-white mb-4">
                Startups
              </h3>
              <div>
                {startups.map((s: any) => (
                  <Link key={s.id} href={`/startup/${s.slug}`}
                    className="flex items-center gap-3 border-t border-white/15 py-3 first:border-t-0">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-graphite text-base font-bold text-cloud">
                      {s.name?.charAt(0)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium text-white truncate">{s.name}</div>
                      <div className="text-xs text-on-surface-variant">{s.industry}, {stageName(s.stage)}</div>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* Member Since */}
          <div className="glass-panel p-6 rounded-2xl border border-white/10">
            <h3 className="text-base font-bold text-white mb-3">
              About
            </h3>
            <div className="space-y-2 text-sm text-on-surface-variant">
              <div className="flex items-center gap-2">
                <Icon name="calendar_today" className="text-[16px]" />
                Joined {new Date(profile.created_at).toLocaleDateString("en-US", { month: "long", year: "numeric" })}
              </div>
              {profile.username && (
                <div className="flex items-center gap-2">
                  <Icon name="alternate_email" className="text-[16px]" />
                  {profile.username}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
