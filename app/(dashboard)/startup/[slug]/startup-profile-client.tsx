"use client";

import { RoleCover } from "@/components/alloy/role-cover";
import { useEffect, useState } from "react";
import { StartupBadgeRow } from "@/components/trust/startup-badges";
import { useStartupBadges } from "@/lib/trust/use-startup-badges";
import { ShareButtons } from "@/components/share/share-buttons";
import { absoluteUrl } from "@/lib/share";
import Link from "next/link";
import Image from "next/image";
import { startupService } from "@/lib/services/startup.service";
import { opportunityService } from "@/lib/services/opportunity.service";
import { profileService } from "@/lib/services/profile.service";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { realtimeService } from "@/lib/services/realtime.service";
import { pitchRequestService } from "@/lib/services/pitch-request.service";
import { ProfileLink } from "@/components/shared/profile-link";
import { Modal } from "@/components/shared/modal";
import { toast } from "@/components/shared/toast";
import { InvestorView } from "@/components/fundraising/investor-view";
import { fundraisingService } from "@/lib/services/fundraising.service";
import { formatMoney, labelFor, ROUND_TYPES, type StartupFundraising } from "@/lib/fundraising";
import type {
  PublicStartup,
  PublicOpportunity,
  PublicStartupUpdate,
} from "@/lib/seo/public-data";

interface StartupProfileClientProps {
  slug: string;
  initialStartup: PublicStartup | null;
  initialOpportunities: PublicOpportunity[];
  initialUpdates: PublicStartupUpdate[];
  initialLikesCount: number;
  initialFollowersCount: number;
  initialRankScore: number;
}

export function StartupProfileClient({
  slug,
  initialStartup,
  initialOpportunities,
  initialUpdates,
  initialLikesCount,
  initialFollowersCount,
  initialRankScore,
}: StartupProfileClientProps) {
  const [startup, setStartup] = useState<any>(initialStartup);
  const [opportunities, setOpportunities] = useState<any[]>(initialOpportunities);
  const [members, setMembers] = useState<any[]>([]);
  const [posts, setPosts] = useState<any[]>([]);
  const [updates] = useState<PublicStartupUpdate[]>(initialUpdates);
  const [loading, setLoading] = useState(!initialStartup);
  const [isFollowing, setIsFollowing] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [isLiked, setIsLiked] = useState(false);
  const [likesCount, setLikesCount] = useState(initialLikesCount);
  const [followersCount, setFollowersCount] = useState(initialFollowersCount);
  const [rankScore, setRankScore] = useState(initialRankScore);
  const [profile, setProfile] = useState<any>(null);
  const [activeTab, setActiveTab] = useState("overview");
  const [pitchRequested, setPitchRequested] = useState(false);
  const [pitchStatus, setPitchStatus] = useState<string | null>(null);
  const [showPitchModal, setShowPitchModal] = useState(false);
  const [pitchMessage, setPitchMessage] = useState("");
  const [sendingPitch, setSendingPitch] = useState(false);
  const [fundraising, setFundraising] = useState<StartupFundraising | null>(null);
  const [fundraisingOpened, setFundraisingOpened] = useState(false);
  const badges = useStartupBadges([startup?.id])[startup?.id ?? ""];
  useEffect(() => {
    if (activeTab === "fundraising") setFundraisingOpened(true);
  }, [activeTab]);

  // Deep links such as /startup/acme?tab=fundraising open that tab.
  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("tab");
    if (t && ["overview", "fundraising", "team", "opportunities", "updates"].includes(t)) {
      setActiveTab(t);
    }
  }, []);

  const loadData = async () => {
    try {
      const { data: prof } = await profileService.getCurrentProfile();
      setProfile(prof);

      let s = initialStartup;
      if (!s || prof) {
        const { data: fetched } = await startupService.getStartupBySlug(slug);
        if (fetched) {
          s = fetched as any;
          setStartup(fetched);
        }
      }
      if (!s) {
        setLoading(false);
        return;
      }

      if (prof) {
        // "Who viewed you" for founders; the database ignores the team's own visits.
        getSupabaseBrowserClient()
          .rpc("record_startup_view", { p_startup_id: s.id })
          .then(() => undefined, () => undefined);
        const [membersRes, oppsRes] = await Promise.all([
          startupService.getMembers(s.id),
          opportunityService.listOpportunities({ startupId: s.id }),
        ]);
        setMembers(membersRes.data || []);
        if (oppsRes.data?.length) setOpportunities(oppsRes.data);

        const supabase = getSupabaseBrowserClient();
        const { data: postData } = await supabase
          .from("posts")
          .select("*, author:profiles!posts_author_id_fkey(name, avatar_url)")
          .eq("startup_id", s.id)
          .order("created_at", { ascending: false })
          .limit(5);
        setPosts(postData || []);

        const [{ isFollowing }, { isLiked }, { data: savedData }] =
          await Promise.all([
            startupService.isFollowing(s.id, prof.id),
            startupService.isLiked(s.id, prof.id),
            supabase
              .from("saved_startups")
              .select("id")
              .eq("startup_id", s.id)
              .eq("user_id", prof.id)
              .maybeSingle(),
          ]);
        setIsFollowing(isFollowing);
        setIsLiked(isLiked);
        setIsSaved(!!savedData);

        const { data: fr } = await fundraisingService.get(s.id);
        setFundraising(fr);

        if (prof.role === "investor") {
          const { data: pitchData } = await pitchRequestService.hasPitchRequest(
            prof.id,
            s.id
          );
          if (pitchData) {
            setPitchRequested(true);
            setPitchStatus(pitchData.status);
          }
        }

        const [{ count: likes }, { count: followers }, { data: ranking }] =
          await Promise.all([
            supabase
              .from("startup_likes")
              .select("*", { count: "exact", head: true })
              .eq("startup_id", s.id),
            supabase
              .from("startup_followers")
              .select("*", { count: "exact", head: true })
              .eq("startup_id", s.id),
            supabase
              .from("startup_rankings")
              .select("score")
              .eq("startup_id", s.id)
              .maybeSingle(),
          ]);
        setLikesCount(likes ?? initialLikesCount);
        setFollowersCount(followers ?? initialFollowersCount);
        setRankScore(ranking?.score ?? initialRankScore);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (slug) loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  useEffect(() => {
    if (!startup?.id || !profile) return;

    const unsubscribe = realtimeService.subscribeToStartupEngagement(
      startup.id,
      {
        onLike: (payload) => {
          if (payload.eventType === "INSERT") setLikesCount((c) => c + 1);
          if (payload.eventType === "DELETE")
            setLikesCount((c) => Math.max(0, c - 1));
        },
        onFollow: (payload) => {
          if (payload.eventType === "INSERT") setFollowersCount((c) => c + 1);
          if (payload.eventType === "DELETE")
            setFollowersCount((c) => Math.max(0, c - 1));
        },
        onRankingUpdate: (payload) => {
          if (payload.new && payload.new.score !== undefined) {
            setRankScore(payload.new.score);
          }
        },
      }
    );

    return () => unsubscribe();
  }, [startup?.id, profile]);

  const handleFollow = async () => {
    if (!profile || !startup) {
      window.location.href = "/login";
      return;
    }
    if (startup.owner_id === profile.id) {
      toast.info("You cannot follow your own startup.");
      return;
    }

    const prev = isFollowing;
    setIsFollowing(!prev);
    setFollowersCount((c) => (prev ? Math.max(0, c - 1) : c + 1));

    const { error } = prev
      ? await startupService.unfollowStartup(startup.id, profile.id)
      : await startupService.followStartup(startup.id, profile.id);

    if (error) {
      setIsFollowing(prev);
      setFollowersCount((c) => (prev ? c + 1 : Math.max(0, c - 1)));
      toast.error("Unable to update follow status. Please try again.");
    } else {
      toast.success(prev ? `Unfollowed ${startup.name}.` : `Following ${startup.name}.`);
    }
  };

  const handleLike = async () => {
    if (!profile || !startup) {
      window.location.href = "/login";
      return;
    }

    const prev = isLiked;
    setIsLiked(!prev);
    setLikesCount((c) => (prev ? Math.max(0, c - 1) : c + 1));

    const { error } = prev
      ? await startupService.unlikeStartup(startup.id, profile.id)
      : await startupService.likeStartup(startup.id, profile.id);

    if (error) {
      setIsLiked(prev);
      setLikesCount((c) => (prev ? c + 1 : Math.max(0, c - 1)));
      toast.error("Failed to update like. Please try again.");
    }
  };

  const handleSave = async () => {
    if (!profile || !startup) return;
    const supabase = getSupabaseBrowserClient();
    if (isSaved) {
      const { error } = await supabase
        .from("saved_startups")
        .delete()
        .eq("startup_id", startup.id)
        .eq("user_id", profile.id);
      if (error) {
        toast.error("Failed to remove from saved startups.");
        return;
      }
      toast.info(`Removed ${startup.name} from saved startups.`);
    } else {
      const { error } = await supabase
        .from("saved_startups")
        .insert({ startup_id: startup.id, user_id: profile.id });
      if (error) {
        toast.error("Failed to save startup.");
        return;
      }
      toast.success(`Saved ${startup.name}.`);
    }
    setIsSaved(!isSaved);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-8 h-8 border-2 border-white/20 border-t-white rounded-full animate-spin" />
      </div>
    );
  }
  if (!startup) {
    return (
      <div className="text-center py-20 text-on-surface-variant">
        Startup not found
      </div>
    );
  }

  const tabs = [
    { key: "overview", label: "Overview" },
    { key: "fundraising", label: "Fundraising" },
    { key: "team", label: "Team" },
    { key: "opportunities", label: "Opportunities" },
    { key: "updates", label: "Updates" },
  ];

  const teamSize = Math.max(startup.team_size || 0, members.length, 1);

  return (
    <>
      {/* Hero */}
      <div className="glass-panel rounded-2xl border border-white/10 overflow-hidden mb-8 mt-2">
        <div className="relative h-32 overflow-hidden bg-surface-container-high sm:h-44">
          {!startup.cover_image && <RoleCover role="founder" className="absolute inset-0" />}
          {startup.cover_image && (
            <Image
              src={startup.cover_image}
              alt={`${startup.name} banner`}
              fill
              priority
              sizes="(max-width: 1200px) 100vw, 1200px"
              className="object-cover opacity-50"
            />
          )}
        </div>
        <div className="p-6 -mt-10 relative z-10">
          <div className="flex flex-col md:flex-row justify-between md:items-end gap-4">
            <div className="flex items-end gap-4">
              {startup.logo_url ? (
                <Image
                  src={startup.logo_url}
                  alt={`${startup.name} logo`}
                  width={80}
                  height={80}
                  priority
                  className="w-20 h-20 rounded-2xl object-cover border-4 border-surface-container shadow-lg bg-surface-container"
                />
              ) : (
                <div className="w-20 h-20 rounded-2xl bg-surface-container border-4 border-surface-container flex items-center justify-center text-3xl font-bold text-white shadow-lg">
                  {startup.name.charAt(0)}
                </div>
              )}
              <div>
                <h1 className="text-2xl sm:text-3xl font-bold text-white">
                  {startup.name}
                </h1>
                <p className="text-sm text-on-surface-variant">
                  {startup.industry || "Technology"} &bull;{" "}
                  <span className="capitalize">
                    {startup.stage?.replace("_", " ")}
                  </span>{" "}
                  &bull; {teamSize === 1 ? "1 person" : `${teamSize} people`}
                  {fundraising?.is_raising && (
                    <button
                      type="button"
                      onClick={() => setActiveTab("fundraising")}
                      className="ml-2 px-2 py-0.5 bg-emerald-500/15 text-emerald-400 rounded-full text-xs font-bold border border-emerald-500/20 hover:bg-emerald-500/25"
                    >
                      Raising{fundraising.ask_amount ? ` ${formatMoney(fundraising.ask_amount, fundraising.currency)}` : ""}
                      {fundraising.round_type ? ` • ${labelFor(ROUND_TYPES, fundraising.round_type)}` : ""}
                    </button>
                  )}
                  {rankScore > 0 && (
                    <span className="ml-2 px-2 py-0.5 bg-emerald-500/20 text-emerald-400 rounded-full text-xs font-bold border border-emerald-500/20">
                      Rank Score: {rankScore}
                    </span>
                  )}
                </p>
                <StartupBadgeRow badges={badges} className="mt-2" />
              </div>
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                onClick={handleLike}
                className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all flex items-center gap-2 border ${
                  isLiked
                    ? "bg-rose-500/10 text-rose-400 border-rose-500/20"
                    : "bg-white/5 text-white border-white/10 hover:bg-white/10"
                }`}
              >
                <span
                  aria-hidden="true"
                  className="material-symbols-outlined text-[18px]"
                  style={
                    isLiked ? { fontVariationSettings: "'FILL' 1" } : undefined
                  }
                >
                  favorite
                </span>
                {likesCount > 0 && `${likesCount} `}{isLiked ? "Liked" : "Like"}
              </button>
              {profile && (
                <button
                  onClick={handleSave}
                  className="px-4 py-2 rounded-xl text-sm font-semibold bg-white/5 text-white border border-white/10 hover:bg-white/10 transition-all"
                >
                  {isSaved ? "Saved" : "Save"}
                </button>
              )}
              {profile?.role === "investor" &&
                (pitchRequested ? (
                  <span
                    className={`px-5 py-2 rounded-xl text-sm font-semibold flex items-center gap-2 border ${
                      pitchStatus === "accepted"
                        ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                        : pitchStatus === "declined"
                        ? "bg-red-500/10 text-red-400 border-red-500/20"
                        : "bg-amber-500/10 text-amber-400 border-amber-500/20"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className="material-symbols-outlined text-[18px]"
                    >
                      handshake
                    </span>
                    {pitchStatus === "accepted"
                      ? "Pitch Accepted"
                      : pitchStatus === "declined"
                      ? "Declined"
                      : "Pitch Requested"}
                  </span>
                ) : null)}
              {profile?.role === "investor" && pitchRequested && (
                <Link
                  href={pitchStatus === "accepted" ? `/messages?to=${startup?.owner_id}` : "/pitch-requests"}
                  className="px-4 py-2 rounded-xl text-sm font-semibold bg-white/5 text-white border border-white/10 hover:bg-white/10 transition-all"
                >
                  {pitchStatus === "accepted" ? "Message founder" : "View request"}
                </Link>
              )}
              {profile?.role === "investor" &&
                (pitchRequested ? null : (
                  <button
                    onClick={() => setShowPitchModal(true)}
                    className="px-5 py-2 bg-emerald-500 text-black rounded-xl text-sm font-semibold hover:bg-emerald-400 transition-all flex items-center gap-2"
                  >
                    <span
                      aria-hidden="true"
                      className="material-symbols-outlined text-[18px]"
                    >
                      handshake
                    </span>{" "}
                    Request Pitch
                  </button>
                ))}
              <button
                onClick={handleFollow}
                className={`px-5 py-2 rounded-xl text-sm font-semibold transition-all flex items-center gap-2 ${
                  isFollowing
                    ? "bg-white/10 text-white border border-white/10"
                    : "bg-primary text-on-primary hover:bg-primary/90"
                }`}
              >
                {followersCount > 0 && `${followersCount} `}{isFollowing ? "Following" : "Follow"}
              </button>
              <Link
                href={`/startup/${startup.slug}/journey`}
                className="px-4 py-2 rounded-xl text-sm font-semibold bg-white/5 text-white border border-white/10 hover:bg-white/10 transition-all"
              >
                Progress
              </Link>
            </div>
          </div>
          <ShareButtons
            className="mt-5"
            url={absoluteUrl(`/startup/${startup.slug}`)}
            text={`${startup.name}${startup.description ? `: ${String(startup.description).slice(0, 140)}` : ""} on AlloySphere`}
            subject={`${startup.name} on AlloySphere`}
          />
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 mb-8 border-b border-white/5 pb-px overflow-x-auto">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            aria-pressed={activeTab === tab.key}
            className={`px-4 py-2.5 text-sm font-medium transition-colors border-b-2 -mb-px whitespace-nowrap ${
              activeTab === tab.key
                ? "text-white border-white"
                : "text-on-surface-variant border-transparent hover:text-white"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Overview Section (Always rendered in SSR for crawlability when overview is active) */}
      {activeTab === "overview" && (
        <div className="space-y-6 animate-in fade-in">
          <section className="glass-panel p-6 rounded-2xl border border-white/10">
            <h2 className="text-lg font-bold text-white mb-3">
              About {startup.name}
            </h2>
            <p className="text-sm text-on-surface-variant leading-relaxed">
              {startup.description ||
                `${startup.name} is an active ${startup.industry || "technology"} startup building on AlloySphere.`}
            </p>
          </section>

          {startup.website && (
            <section className="glass-panel p-6 rounded-2xl border border-white/10">
              <h2 className="text-lg font-bold text-white mb-3">
                Official Website
              </h2>
              <a
                href={startup.website}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm text-white hover:underline inline-flex items-center gap-2"
              >
                <span
                  aria-hidden="true"
                  className="material-symbols-outlined text-[16px]"
                >
                  language
                </span>{" "}
                {startup.website}
              </a>
            </section>
          )}

          {opportunities.length > 0 && (
            <section className="glass-panel p-6 rounded-2xl border border-white/10">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold text-white">
                  Open Opportunities at {startup.name}
                </h2>
                <Link
                  href="/opportunities"
                  className="text-xs text-on-surface-variant hover:text-white"
                >
                  All Opportunities
                </Link>
              </div>
              <div className="space-y-3">
                {opportunities.map((opp: any) => (
                  <div
                    key={opp.id}
                    className="p-4 rounded-xl bg-white/[0.02] border border-white/5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <h3 className="text-sm font-bold text-white">
                        <Link
                          href={`/opportunities/${opp.id}`}
                          className="hover:underline"
                        >
                          {opp.title}
                        </Link>
                      </h3>
                      <p className="text-xs text-on-surface-variant capitalize mt-0.5">
                        {opp.commitment?.replace("_", " ")} &bull;{" "}
                        {opp.location || "Remote"}
                      </p>
                    </div>
                    <Link
                      href={`/opportunities/${opp.id}`}
                      className="px-4 py-1.5 bg-white/5 border border-white/10 text-white rounded-lg text-xs font-semibold hover:bg-white/10 text-center"
                    >
                      View Role
                    </Link>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Kept mounted once opened so switching tabs doesn't refetch. */}
      {fundraisingOpened && (
        <div className={activeTab === "fundraising" ? "" : "hidden"}>
          <InvestorView
            startup={startup}
            viewer={profile}
            members={members}
            onLoaded={setFundraising}
          />
        </div>
      )}

      {activeTab === "team" && (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4 animate-in fade-in">
          <h2 className="sr-only">Team Members</h2>
          {members.length > 0 ? (
            members.map((m: any) => (
              <ProfileLink
                key={m.id}
                profileId={m.profile?.id || m.user_id}
                role={m.profile?.role}
                className="glass-panel p-5 rounded-xl border border-white/10 hover:border-white/20 transition-all flex items-center gap-4"
              >
                {m.profile?.avatar_url ? (
                  <Image
                    src={m.profile.avatar_url}
                    alt={`${m.profile?.name || "Team member"} avatar`}
                    width={48}
                    height={48}
                    className="w-12 h-12 rounded-xl object-cover border border-white/10"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-sm font-bold text-white">
                    {(m.profile?.name || "M").substring(0, 2).toUpperCase()}
                  </div>
                )}
                <div>
                  <div className="text-sm font-bold text-white">
                    {m.profile?.name}
                  </div>
                  <div className="text-xs text-on-surface-variant">
                    {m.profile?.headline || ""}
                  </div>
                  <span className="text-[10px] font-bold text-on-surface-variant capitalize">
                    {m.role}
                  </span>
                </div>
              </ProfileLink>
            ))
          ) : (
            <p className="text-sm text-on-surface-variant md:col-span-2 glass-panel p-6 rounded-xl border border-white/10">
              {profile
                ? "No active public team members listed."
                : "Sign in to view detailed team member profiles."}
            </p>
          )}
        </section>
      )}

      {activeTab === "opportunities" && (
        <section className="space-y-4 animate-in fade-in">
          <h2 className="sr-only">Open Roles</h2>
          {profile?.id === startup.owner_id && (
            <div className="flex items-center justify-between glass-panel p-4 rounded-xl border border-white/5 mb-2">
              <span className="text-sm text-on-surface-variant">
                You can manage and remove roles you&apos;ve posted.
              </span>
            </div>
          )}
          {opportunities.length > 0 ? (
            opportunities.map((opp: any) => (
              <div
                key={opp.id}
                className="glass-panel p-6 rounded-xl border border-white/10 hover:border-white/20 transition-all"
              >
                <div className="flex justify-between items-start mb-3">
                  <h3 className="text-lg font-bold text-white">
                    <Link
                      href={`/opportunities/${opp.id}`}
                      className="hover:underline"
                    >
                      {opp.title}
                    </Link>
                  </h3>
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-[10px] px-2 py-1 rounded font-bold ${
                        opp.status === "open"
                          ? "bg-emerald-500/20 text-emerald-400"
                          : "bg-white/5 text-on-surface-variant"
                      }`}
                    >
                      {opp.status}
                    </span>
                    {profile?.id === startup.owner_id && (
                      <button
                        onClick={async () => {
                          if (
                            !confirm(
                              `Are you sure you want to delete the role "${opp.title}"? This action cannot be undone.`
                            )
                          )
                            return;
                          const { error } =
                            await opportunityService.deleteOpportunity(opp.id);
                          if (error) {
                            console.error("[DeleteOpportunity]", error);
                            toast.error("Failed to delete opportunity. Please try again.");
                          } else {
                            setOpportunities((prev) =>
                              prev.filter((o) => o.id !== opp.id)
                            );
                            toast.success(`Deleted role "${opp.title}".`);
                          }
                        }}
                        className="p-1.5 text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"
                        title="Delete this role"
                      >
                        <span className="material-symbols-outlined text-[18px]">
                          delete
                        </span>
                      </button>
                    )}
                  </div>
                </div>
                {opp.description && (
                  <p className="text-sm text-on-surface-variant mb-4 line-clamp-2">
                    {opp.description}
                  </p>
                )}
                <div className="flex flex-wrap gap-2 mb-4">
                  {opp.required_skills?.map((s: string) => (
                    <span
                      key={s}
                      className="bg-white/5 text-on-surface-variant text-xs px-2 py-0.5 rounded"
                    >
                      {s}
                    </span>
                  ))}
                </div>
                <div className="flex items-center justify-between text-xs text-on-surface-variant border-t border-white/5 pt-4">
                  <div className="flex items-center gap-4">
                    <span className="capitalize">
                      {opp.commitment?.replace("_", " ")}
                    </span>
                    <span>{opp.location}</span>
                    {opp.equity_range && <span>{opp.equity_range} equity</span>}
                  </div>
                  <Link
                    href={`/opportunities/${opp.id}`}
                    className="px-4 py-1.5 bg-primary text-on-primary rounded-lg text-xs font-semibold hover:bg-primary/90"
                  >
                    View &amp; Apply
                  </Link>
                </div>
              </div>
            ))
          ) : (
            <p className="text-center text-on-surface-variant py-8">
              No open positions right now.
            </p>
          )}
        </section>
      )}

      {activeTab === "updates" && (
        <section className="space-y-4 animate-in fade-in">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-white">Recent Updates</h2>
            <Link
              href={`/startup/${startup.slug}/journey`}
              className="text-xs text-on-surface-variant hover:text-white"
            >
              Full Journey Timeline
            </Link>
          </div>
          {updates.length > 0 &&
            updates.map((upd) => (
              <div
                key={upd.id}
                className="glass-panel p-5 rounded-xl border border-white/10"
              >
                <div className="flex items-center justify-between gap-2 mb-2">
                  <h3 className="text-sm font-bold text-white">{upd.title}</h3>
                  <span className="text-xs text-on-surface-variant">
                    {new Date(upd.created_at).toLocaleDateString()}
                  </span>
                </div>
                {upd.content && (
                  <p className="text-sm text-on-surface-variant leading-relaxed">
                    {upd.content}
                  </p>
                )}
              </div>
            ))}
          {posts.length > 0 ? (
            posts.map((post: any) => (
              <div
                key={post.id}
                className="glass-panel p-5 rounded-xl border border-white/10"
              >
                <div className="flex items-center gap-3 mb-3">
                  <ProfileLink
                    profileId={post.author_id}
                    className="flex items-center gap-3 hover:opacity-80 transition-opacity"
                  >
                    {post.author?.avatar_url ? (
                      <Image
                        src={post.author.avatar_url}
                        alt={`${post.author?.name || "Author"} avatar`}
                        width={32}
                        height={32}
                        className="w-8 h-8 rounded-lg object-cover"
                      />
                    ) : (
                      <div className="w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center text-xs font-bold text-white">
                        {(post.author?.name || "U").charAt(0)}
                      </div>
                    )}
                    <div>
                      <span className="text-sm font-medium text-white">
                        {post.author?.name}
                      </span>
                      <span className="text-xs text-on-surface-variant ml-2">
                        {new Date(post.created_at).toLocaleDateString()}
                      </span>
                    </div>
                  </ProfileLink>
                </div>
                <p className="text-sm text-on-surface leading-relaxed">
                  {post.content}
                </p>
                <div className="flex items-center gap-4 mt-3 pt-3 border-t border-white/5 text-xs text-on-surface-variant">
                  <span className="flex items-center gap-1">
                    <span
                      aria-hidden="true"
                      className="material-symbols-outlined text-[14px]"
                    >
                      favorite
                    </span>{" "}
                    {post.likes_count || 0}
                  </span>
                  <span className="flex items-center gap-1">
                    <span
                      aria-hidden="true"
                      className="material-symbols-outlined text-[14px]"
                    >
                      chat_bubble
                    </span>{" "}
                    {post.comments_count || 0}
                  </span>
                </div>
              </div>
            ))
          ) : updates.length === 0 ? (
            <p className="text-center text-on-surface-variant py-8">
              No updates posted yet.
            </p>
          ) : null}
        </section>
      )}

      {/* Pitch Request Modal */}
      <Modal
        open={showPitchModal}
        onClose={() => setShowPitchModal(false)}
        title="Request a Pitch"
        size="lg"
      >
        <div className="space-y-4">
          <div className="glass-panel p-4 rounded-xl border border-white/5">
            <div className="text-sm font-medium text-white">{startup?.name}</div>
            <div className="text-xs text-on-surface-variant capitalize">
              {startup?.industry} &bull; {startup?.stage?.replace("_", " ")}
            </div>
          </div>
          <div className="space-y-2">
            <label className="text-sm text-on-surface-variant font-medium">
              Message to Founder
            </label>
            <textarea
              value={pitchMessage}
              onChange={(e) => setPitchMessage(e.target.value)}
              className="w-full bg-surface-container-high border border-white/10 rounded-xl p-3 text-sm text-white focus:border-white/40 focus:outline-none min-h-[120px] resize-none"
              placeholder="Tell the founder why you're interested and what you'd like to learn about their startup..."
            />
          </div>
          <div className="flex justify-end gap-3 pt-4 border-t border-white/5">
            <button
              onClick={() => setShowPitchModal(false)}
              className="px-4 py-2 text-sm text-on-surface-variant hover:text-white"
            >
              Cancel
            </button>
            <button
              onClick={async () => {
                if (!profile || !startup) return;
                setSendingPitch(true);
                try {
                  const { error } = await pitchRequestService.createPitchRequest({
                    investor_id: profile.id,
                    startup_id: startup.id,
                    founder_id: startup.owner_id,
                    message: pitchMessage || null,
                  });
                  if (error) {
                    if (error.code === "23505") {
                      setPitchRequested(true);
                      setPitchStatus("pending");
                      toast.info("You already sent a pitch request to this startup.");
                    } else if (error.code === "LIMIT_EXCEEDED") {
                      toast.error(error.message);
                    } else {
                      console.error(error);
                      toast.error("Failed to send pitch request. Please try again.");
                    }
                  } else {
                    setPitchRequested(true);
                    setPitchStatus("pending");
                    toast.success("Pitch request sent to the founder.");
                  }
                  if (!error || error.code === "23505") {
                    setShowPitchModal(false);
                    setPitchMessage("");
                  }
                } catch (e) {
                  console.error(e);
                  toast.error("An unexpected error occurred while sending your request.");
                } finally {
                  setSendingPitch(false);
                }
              }}
              disabled={sendingPitch}
              className="px-6 py-2 bg-emerald-500 text-black rounded-xl text-sm font-semibold hover:bg-emerald-400 disabled:opacity-50 transition-all"
            >
              {sendingPitch ? "Sending..." : "Send Pitch Request"}
            </button>
          </div>
        </div>
      </Modal>
    </>
  );
}
