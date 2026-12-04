"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { profileService } from "@/lib/services/profile.service";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { PublicTalentProfile } from "@/lib/seo/public-data";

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
  const router = useRouter();

  const loadData = async () => {
    try {
      const { data: myProf } = await profileService.getCurrentProfile();
      if (myProf) {
        setMyProfileId(myProf.id);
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
      <div className="glass-panel p-8 rounded-2xl border border-white/10 relative overflow-hidden mb-6">
        <div className="absolute top-0 left-0 w-full h-32 bg-gradient-to-b from-primary/10 to-transparent" />

        <div className="relative z-10 flex flex-col md:flex-row gap-6 items-start md:items-end">
          {profile.avatar_url ? (
            <Image
              src={profile.avatar_url}
              alt={`${profile.name} avatar`}
              width={96}
              height={96}
              priority
              className="w-24 h-24 rounded-2xl object-cover border-4 border-surface-container"
            />
          ) : (
            <div className="w-24 h-24 rounded-2xl bg-primary/15 border-4 border-surface-container flex items-center justify-center text-4xl font-bold text-primary shadow-lg">
              {profile.name?.charAt(0)}
            </div>
          )}

          <div className="flex-1">
            <h1 className="text-2xl font-bold text-white">{profile.name}</h1>
            <p className="text-sm text-primary uppercase font-bold tracking-wider">
              {profile.headline || "Talent"}
            </p>
            <p className="text-on-surface-variant mt-1 text-sm">
              {profile.location || "Location not specified"}
            </p>
          </div>

          <div className="flex gap-3 mt-4 md:mt-0">
            {myProfileId ? (
              <>
                <button
                  onClick={() => router.push("/workspace/recruitment")}
                  className="px-5 py-2 bg-primary text-on-primary rounded-xl text-sm font-semibold hover:bg-primary/90 transition-all flex items-center gap-2"
                >
                  <span
                    aria-hidden="true"
                    className="material-symbols-outlined text-[18px]"
                  >
                    add
                  </span>{" "}
                  Recruit
                </button>
                <button
                  onClick={async () => {
                    const supabase = getSupabaseBrowserClient();
                    const { data: existing } = await supabase.rpc(
                      "find_or_create_dm",
                      {
                        p_user_a: myProfileId,
                        p_user_b: id,
                      }
                    );
                    if (existing) {
                      router.push(`/messages/${existing}`);
                    } else {
                      const { data: conv } = await supabase
                        .from("conversations")
                        .insert({ created_by: myProfileId, type: "direct" })
                        .select("id")
                        .single();
                      if (conv) {
                        await supabase
                          .from("conversation_participants")
                          .insert([
                            { conversation_id: conv.id, user_id: myProfileId },
                            { conversation_id: conv.id, user_id: id },
                          ]);
                        router.push(`/messages/${conv.id}`);
                      }
                    }
                  }}
                  className="px-4 py-2 bg-white/5 text-white rounded-xl text-sm font-semibold border border-white/10 hover:bg-white/10 transition-colors"
                >
                  Message
                </button>
              </>
            ) : (
              <Link
                href="/login"
                className="px-5 py-2 bg-primary text-on-primary rounded-xl text-sm font-semibold hover:bg-primary/90 transition-colors"
              >
                Sign In to Connect
              </Link>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-1 space-y-6">
          <section className="glass-panel p-6 rounded-2xl border border-white/10">
            <h2 className="font-bold text-white mb-4 text-sm uppercase tracking-wider">
              Links
            </h2>
            <div className="space-y-3 text-sm">
              {profile.portfolio_url && (
                <a
                  href={profile.portfolio_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 text-primary hover:underline"
                >
                  <span
                    aria-hidden="true"
                    className="material-symbols-outlined text-[16px]"
                  >
                    language
                  </span>{" "}
                  Portfolio
                </a>
              )}
              {profile.linkedin_url && (
                <a
                  href={profile.linkedin_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 text-primary hover:underline"
                >
                  <span
                    aria-hidden="true"
                    className="material-symbols-outlined text-[16px]"
                  >
                    link
                  </span>{" "}
                  LinkedIn
                </a>
              )}
              {profile.github_url && (
                <a
                  href={profile.github_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 text-primary hover:underline"
                >
                  <span
                    aria-hidden="true"
                    className="material-symbols-outlined text-[16px]"
                  >
                    code
                  </span>{" "}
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
            <h2 className="font-bold text-white mb-4 text-sm uppercase tracking-wider">
              About
            </h2>
            <p className="text-sm text-on-surface-variant leading-relaxed whitespace-pre-wrap">
              {profile.bio || "No bio provided."}
            </p>
          </section>

          {profile.skills && profile.skills.length > 0 && (
            <section className="glass-panel p-6 rounded-2xl border border-white/10">
              <h2 className="font-bold text-white mb-4 text-sm uppercase tracking-wider">
                Skills &amp; Technologies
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
