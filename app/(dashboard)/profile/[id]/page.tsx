"use client";

import { ProfileTop, actionButton } from "@/components/profile/profile-top";
import { ReportButton } from "@/components/shared/report-button";
import { Icon } from "@/components/ui/icon";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { profileService } from "@/lib/services/profile.service";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { linkHref } from "@/lib/links";

export default function PublicProfilePage() {
  const params = useParams();
  const id = params.id as string;
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  
  const [followers, setFollowers] = useState(0);
  const [following, setFollowing] = useState(0);
  const [myProfileId, setMyProfileId] = useState<string | null>(null);
  const router = useRouter();

  const loadData = async () => {
    try {
      const { data } = await profileService.getProfile(id);
      if (!data) return;
      setProfile(data);

      const supabase = getSupabaseBrowserClient();
      const [{ count: fCount }, { count: flCount }] = await Promise.all([
        supabase.from('connections').select('*', { count: 'exact', head: true }).eq('user_b_id', id),
        supabase.from('connections').select('*', { count: 'exact', head: true }).eq('user_a_id', id)
      ]);
      setFollowers(fCount || 0);
      setFollowing(flCount || 0);

      const { data: myProf } = await profileService.getCurrentProfile();
      if (myProf) {
        setMyProfileId(myProf.id);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (id) loadData();
  }, [id]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-8 h-8 border-2 border-white/20 border-t-white rounded-full animate-spin" />
      </div>
    );
  }

  if (!profile) {
    return <div className="text-center py-20 text-on-surface-variant">Profile not found</div>;
  }

  return (
    <div className="w-full animate-in fade-in pb-12">
      <Link href="/discover" className="text-sm text-on-surface-variant hover:text-white mb-4 inline-flex items-center gap-1 transition-colors">
        <Icon name="arrow_back" className="text-[16px]" /> Back
      </Link>

      <ProfileTop
        role={profile.role}
        name={profile.name}
        avatarUrl={profile.avatar_url}
        headline={profile.headline || <span className="inline-block first-letter:uppercase">{profile.role}</span>}
        meta={profile.location}
      >
        {myProfileId && myProfileId !== id && (
          <button type="button" onClick={() => router.push(`/messages?to=${id}`)} className={actionButton}>
            Message
          </button>
        )}
        {myProfileId !== id && <ReportButton kind="profile" id={id} what="this profile" className="inline-flex min-h-11 items-center px-2 text-sm text-on-surface-variant underline-offset-4 hover:text-white hover:underline" />}
      </ProfileTop>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-1 space-y-6">
          <div className="glass-panel p-6 rounded-2xl border border-white/10">
            <h3 className="font-bold text-white mb-4 text-sm">Connections</h3>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-on-surface-variant">Followers</span>
                <span className="text-white font-bold">{followers}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-on-surface-variant">Following</span>
                <span className="text-white font-bold">{following}</span>
              </div>
            </div>
          </div>
          
        </div>

        <div className="md:col-span-2 space-y-6">
          <div className="glass-panel p-6 rounded-2xl border border-white/10">
            <h3 className="font-bold text-white mb-4 text-sm">About</h3>
            <p className="text-sm text-on-surface-variant leading-relaxed whitespace-pre-wrap">
              {profile.bio || "No bio yet."}
            </p>
          </div>

          {profile.skills && profile.skills.length > 0 && (
            <div className="glass-panel p-6 rounded-2xl border border-white/10">
              <h3 className="font-bold text-white mb-4 text-sm">Skills</h3>
              <div className="flex flex-wrap gap-2">
                {profile.skills.map((skill: string) => (
                  <span key={skill} className="px-3 py-1 bg-white/5 border border-white/10 rounded-lg text-xs text-on-surface">
                    {skill}
                  </span>
                ))}
              </div>
            </div>
          )}

          {(profile.portfolio_url || profile.linkedin_url || profile.github_url) && <div className="glass-panel p-6 rounded-2xl border border-white/10 flex gap-6">
             {profile.portfolio_url && (
                <a href={linkHref(profile.portfolio_url)} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-sm text-primary hover:underline">
                  <Icon name="language" className="text-[18px]" /> Portfolio
                </a>
             )}
             {profile.linkedin_url && (
                <a href={linkHref(profile.linkedin_url)} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-sm text-primary hover:underline">
                  <Icon name="link" className="text-[18px]" /> LinkedIn
                </a>
             )}
             {profile.github_url && (
                <a href={linkHref(profile.github_url)} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-sm text-primary hover:underline">
                  <Icon name="code" className="text-[18px]" /> GitHub
                </a>
             )}
          </div>}
        </div>
      </div>
    </div>
  );
}
