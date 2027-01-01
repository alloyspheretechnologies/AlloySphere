"use client";

import { ProfileTop, actionButton, quietButton } from "@/components/profile/profile-top";
import { ReportButton } from "@/components/shared/report-button";
import { Icon } from "@/components/ui/icon";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { profileService } from "@/lib/services/profile.service";
import type { PublicTalentProfile } from "@/lib/seo/public-data";
import { linkHref } from "@/lib/links";

interface TalentProfileClientProps {
  id: string;
  initialProfile: PublicTalentProfile | null;
}

export function TalentProfileClient({
  id,
  initialProfile,
}: TalentProfileClientProps) {
  const [profile, setProfile] = useState<any>(initialProfile);
  const [loading, setLoading] = useState(!initialProfile);
  const [myProfileId, setMyProfileId] = useState<string | null>(null);
  const [isFounder, setIsFounder] = useState(false);
  const router = useRouter();

  const loadData = async () => {
    try {
      const { data: myProf } = await profileService.getCurrentProfile();
      if (myProf) {
        setMyProfileId(myProf.id);
        setIsFounder(myProf.role === "founder");
        const { data } = await profileService.getProfile(id);
        if (data) setProfile(data);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (id) loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-8 h-8 border-2 border-white/20 border-t-white rounded-full animate-spin" />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="text-center py-20 text-on-surface-variant">
        Talent not found
      </div>
    );
  }

  return (
    <>
      <ProfileTop role="talent" name={profile.name} avatarUrl={profile.avatar_url} headline={profile.headline || "Talent"} meta={profile.location}>
        {myProfileId === id ? (
          <Link href="/settings" className={quietButton}>
            Edit profile
          </Link>
        ) : myProfileId ? (
          <>
            <button type="button" onClick={() => router.push(`/messages?to=${id}`)} className={actionButton}>
              Message
            </button>
            {isFounder && (
              <button type="button" onClick={() => router.push("/workspace/recruitment")} className={quietButton}>
                Open your roles
              </button>
            )}
          </>
        ) : (
          <Link href="/login" className={actionButton}>
            Sign in to connect
          </Link>
        )}
        {myProfileId !== id && <ReportButton kind="profile" id={id} what="this profile" className="inline-flex min-h-11 items-center px-2 text-sm text-on-surface-variant underline-offset-4 hover:text-white hover:underline" />}
      </ProfileTop>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-1 space-y-6">
          <section className="glass-panel p-6 rounded-2xl border border-white/10">
            <h2 className="font-bold text-white mb-4 text-sm">
              Links
            </h2>
            <div className="space-y-3 text-sm">
              {profile.portfolio_url && (
                <a
                  href={linkHref(profile.portfolio_url)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 text-primary hover:underline"
                >
                  <Icon name="language" className="text-[16px]" />{" "}
                  Portfolio
                </a>
              )}
              {profile.linkedin_url && (
                <a
                  href={linkHref(profile.linkedin_url)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 text-primary hover:underline"
                >
                  <Icon name="link" className="text-[16px]" />{" "}
                  LinkedIn
                </a>
              )}
              {profile.github_url && (
                <a
                  href={linkHref(profile.github_url)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 text-primary hover:underline"
                >
                  <Icon name="code" className="text-[16px]" />{" "}
                  GitHub
                </a>
              )}
              {!profile.portfolio_url &&
                !profile.linkedin_url &&
                !profile.github_url && (
                  <p className="text-xs text-on-surface-variant">
                    No public links added.
                  </p>
                )}
            </div>
          </section>
        </div>

        <div className="md:col-span-2 space-y-6">
          <section className="glass-panel p-6 rounded-2xl border border-white/10">
            <h2 className="font-bold text-white mb-4 text-sm">
              About
            </h2>
            <p className="text-sm text-on-surface-variant leading-relaxed whitespace-pre-wrap">
              {profile.bio || "No bio yet."}
            </p>
          </section>

          {profile.skills && profile.skills.length > 0 && (
            <section className="glass-panel p-6 rounded-2xl border border-white/10">
              <h2 className="font-bold text-white mb-4 text-sm">
                Skills
              </h2>
              <div className="flex flex-wrap gap-2">
                {profile.skills.map((skill: string) => (
                  <span
                    key={skill}
                    className="px-3 py-1 bg-white/5 border border-white/10 rounded-lg text-xs text-on-surface"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </>
  );
}
