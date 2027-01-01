"use client";

import { stageName } from "@/lib/stage";
import { Icon } from "@/components/ui/icon";
import { RoleCover } from "@/components/alloy/role-cover";
import { useEffect, useState } from "react";
import { StartupBadgeRow } from "@/components/trust/startup-badges";
import { useStartupBadges } from "@/lib/trust/use-startup-badges";
import { ShareButtons } from "@/components/share/share-buttons";
import { StartYourOwn } from "@/components/share/start-your-own";
import { absoluteUrl } from "@/lib/share";
import { isSameUpdate, refreshPublicPage } from "@/lib/startup/public-update";
import { postService } from "@/lib/services/post.service";
import Link from "next/link";
import { OptimizedImage } from "@/components/shared/optimized-image";
import { startupService } from "@/lib/services/startup.service";
import { deleteRoleQuestion } from "@/lib/talent/role-validation";
import { opportunityService } from "@/lib/services/opportunity.service";
import { profileService } from "@/lib/services/profile.service";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { realtimeService } from "@/lib/services/realtime.service";
import { pitchRequestService } from "@/lib/services/pitch-request.service";
import { ProfileLink } from "@/components/shared/profile-link";
import { Modal } from "@/components/shared/modal";
import { ReportButton } from "@/components/shared/report-button";
import { toast } from "@/components/shared/toast";
import { useLiveRefresh } from "@/hooks/use-live-refresh";
import { InvestorView } from "@/components/fundraising/investor-view";
import { fundraisingService } from "@/lib/services/fundraising.service";
import { formatMoney, labelFor, ROUND_TYPES, type StartupFundraising } from "@/lib/fundraising";
import type {
  PublicStartup,
  PublicOpportunity,
  PublicStartupUpdate,
} from "@/lib/seo/public-data";
import { linkHref } from "@/lib/links";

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
  const [updates, setUpdates] = useState<PublicStartupUpdate[]>(initialUpdates);
  const [loading, setLoading] = useState(!initialStartup);
  const [isFollowing, setIsFollowing] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [isLiked, setIsLiked] = useState(false);
  const [likesCount, setLikesCount] = useState(initialLikesCount);
  const [followersCount, setFollowersCount] = useState(initialFollowersCount);
  const [rankScore, setRankScore] = useState(initialRankScore);
  const [showScoreHelp, setShowScoreHelp] = useState(false);
  const [profile, setProfile] = useState<any>(null);
  const [activeTab, setActiveTab] = useState("overview");
  const [pitchRequested, setPitchRequested] = useState(false);
  const [pitchStatus, setPitchStatus] = useState<string | null>(null);
  // The founder asked this investor for an intro, rather than the other way round.
  const [founderAsked, setFounderAsked] = useState(false);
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

  const loadPitch = async (investorId: string, startupId: string) => {
    const { data, error } = await pitchRequestService.hasPitchRequest(investorId, startupId);
    if (error) return;
    setPitchRequested(!!data);
    setPitchStatus(data?.status ?? null);
    setFounderAsked(data?.initiated_by === "founder");
  };

  useLiveRefresh(() => {
    if (profile?.role === "investor" && startup) return loadPitch(profile.id, startup.id);
  });

  // The public copy of a startup has no owner_id, so check that someone is signed in first.
  const isOwner = !!profile && profile.id === startup?.owner_id;

  // Investors come to ask for a pitch and the founder is already on the team.
  const hiring = opportunities.length > 0 && profile?.role !== "investor" && profile?.role !== "founder" && !isOwner;

  // A post that is also on the public page is listed once, as the update.
  const otherPosts = posts.filter((post) => !updates.some((u) => isSameUpdate(u, post.content)));

  const deleteRole = async (opp: { id: string; title: string }) => {
    if (!confirm(deleteRoleQuestion(opp.title))) return;
    const { error } = await opportunityService.deleteOpportunity(opp.id);
    if (error) {
      toast.error("Could not delete the role. Please try again.");
      return;
    }
    setOpportunities((prev) => prev.filter((o) => o.id !== opp.id));
    void refreshPublicPage(startup.slug);
    toast.success(`Deleted role "${opp.title}".`);
  };

  const removeUpdate = async (upd: PublicStartupUpdate) => {
    if (!confirm(`Remove "${upd.title}" from your public page? It stays in the community if you posted it there.`)) return;
    const { error } = await postService.removeFromPublicPage(upd.id);
    if (error) {
      toast.error("Couldn't remove the update. Please try again.");
      return;
    }
    setUpdates((prev) => prev.filter((u) => u.id !== upd.id));
    toast.success("Removed from your public page.");
    await refreshPublicPage(startup.slug);
  };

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
        if (!oppsRes.error) setOpportunities(oppsRes.data);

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
          await loadPitch(prof.id, s.id);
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

    // Count again instead of adding one: this person's own like comes back here
    // too, and a removed like doesn't say which startup it was for.
    const recount = async (table: "startup_likes" | "startup_followers", set: (n: number) => void) => {
      const { count } = await getSupabaseBrowserClient()
        .from(table)
        .select("id", { count: "exact", head: true })
        .eq("startup_id", startup.id);
      if (count !== null) set(count);
    };

    return realtimeService.subscribeToStartupEngagement(startup.id, {
      onLike: () => recount("startup_likes", setLikesCount),
      onFollow: () => recount("startup_followers", setFollowersCount),
      onRankingUpdate: (payload) => {
        if (payload.new && payload.new.score !== undefined) setRankScore(payload.new.score);
      },
    });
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
    { key: "opportunities", label: "Roles" },
    { key: "updates", label: "Updates" },
  ];

  const cofounders: string[] = startup.cofounder_names ?? [];
  const teamSize = Math.max(startup.team_size || 0, members.length, 1);

  return (
    <>
      {/* Hero */}
      <header className="mb-6 mt-2">
        <div className="relative h-36 overflow-hidden rounded-[28px] bg-graphite sm:h-56">
          {!startup.cover_image && <RoleCover role="founder" className="absolute inset-0" />}
          {startup.cover_image && (
            <OptimizedImage
              src={startup.cover_image}
              alt={`${startup.name} banner`}
              width={1600}
              height={900}
              priority
              className="h-full w-full object-cover"
            />
          )}
        </div>
        <div className="relative z-10 -mt-12 px-1 sm:-mt-14 sm:px-8">
          <div className="flex flex-col md:flex-row justify-between md:items-end gap-4">
            <div>
              {startup.logo_url ? (
                <OptimizedImage
                  src={startup.logo_url}
                  alt={`${startup.name} logo`}
                  width={80}
                  height={80}
                  priority
                  className="h-24 w-24 rounded-[22px] border-[5px] border-cloud bg-cloud object-cover sm:h-28 sm:w-28"
                />
              ) : (
                <div className="flex h-24 w-24 items-center justify-center rounded-[22px] border-[5px] border-cloud bg-sunshine text-4xl font-bold text-graphite sm:h-28 sm:w-28">
                  {startup.name.charAt(0)}
                </div>
              )}
              <div>
                <h1 className="display mt-4 text-[clamp(2.2rem,4.8vw,3.8rem)] text-white">
                  {startup.name}
                </h1>
                <p className="mt-2 text-lg text-on-surface-variant">
                  {startup.industry || "Technology"},{" "}
                  <span className="first-letter:uppercase">
                    {stageName(startup.stage)}
                  </span>
                  , {teamSize === 1 ? "1 person" : `${teamSize} people`}
                  {fundraising?.is_raising && (
                    <button
                      type="button"
                      onClick={() => setActiveTab("fundraising")}
                      className="ml-2 px-2 py-0.5 bg-graphite text-cloud rounded-full text-xs font-bold"
                    >
                      Raising{fundraising.ask_amount ? ` ${formatMoney(fundraising.ask_amount, fundraising.currency)}` : ""}
                      {fundraising.round_type ? `, ${labelFor(ROUND_TYPES, fundraising.round_type)}` : ""}
                    </button>
                  )}
                  {rankScore > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowScoreHelp((open) => !open)}
                      aria-expanded={showScoreHelp}
                      aria-controls="score-help"
                      className="ml-2 inline-flex min-h-11 items-center align-middle"
                    >
                      <span className="inline-flex items-center gap-1 rounded-full bg-graphite px-2 py-0.5 text-xs font-bold text-cloud">
                        Activity score {rankScore}
                        <Icon name="info" className="text-sm" />
                      </span>
                    </button>
                  )}
                </p>
                {showScoreHelp && (
                  <p id="score-help" className="mt-1 max-w-xl text-sm text-white">
                    The score goes up when the startup fills in its profile, posts updates, and gets
                    likes, followers and saves from investors. We use it to order trending startups. It
                    is not a rating of the business or investment advice.
                  </p>
                )}
                {(startup.founder_name || cofounders.length > 0) && (
                  <p className="mt-2 break-words text-sm text-white">
                    {startup.founder_name && <>Founder: <strong>{startup.founder_name}</strong></>}
                    {startup.founder_name && cofounders.length > 0 && <br />}
                    {cofounders.length > 0 && (
                      <>{cofounders.length === 1 ? "Co-founder" : "Co-founders"}: <strong>{cofounders.join(", ")}</strong></>
                    )}
                  </p>
                )}
                {isOwner && !startup.founder_name && (
                  <Link href="/workspace/settings" className="mt-2 inline-block text-sm font-semibold text-white underline">
                    Add founder names
                  </Link>
                )}
                <StartupBadgeRow badges={badges} className="mt-2" />
              </div>
            </div>
            <div className="flex flex-wrap gap-3">
              {isOwner && (!startup.logo_url || !startup.cover_image) && (
                <Link
                  href="/workspace/settings#pictures"
                  className="inline-flex items-center rounded-xl border border-white/30 px-4 py-2 text-sm font-semibold text-white transition-all hover:border-white"
                >
                  {startup.logo_url ? "Add a cover" : startup.cover_image ? "Add a logo" : "Add logo and cover"}
                </Link>
              )}
              <button
                onClick={handleLike}
                className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all flex items-center gap-2 border ${
                  isLiked
                    ? "bg-graphite text-cloud border-graphite"
                    : "border-white/30 text-white hover:border-white"
                }`}
              >
                <Icon name="favorite" filled={isLiked} className="text-[18px]" />
                {likesCount > 0 && `${likesCount} `}{isLiked ? "Liked" : "Like"}
              </button>
              {profile && (
                <button
                  onClick={handleSave}
                  className="px-4 py-2 rounded-xl text-sm font-semibold border border-white/30 text-white hover:border-white transition-all"
                >
                  {isSaved ? "Saved" : "Save"}
                </button>
              )}
              {profile?.role === "investor" &&
                (pitchRequested ? (
                  <span
                    className={`px-5 py-2 rounded-xl text-sm font-semibold flex items-center gap-2 border ${
                      pitchStatus === "accepted"
                        ? "bg-graphite text-cloud"
                        : pitchStatus === "declined"
                        ? "bg-red-500/10 text-red-400 border-red-500/20"
                        : "bg-sunshine text-graphite"
                    }`}
                  >
                    <Icon name="handshake" className="text-[18px]" />
                    {pitchStatus === "accepted"
                      ? founderAsked ? "Intro accepted" : "Pitch accepted"
                      : pitchStatus === "declined"
                      ? "Declined"
                      : founderAsked ? "Wants an intro with you" : "Pitch requested"}
                  </span>
                ) : null)}
              {profile?.role === "investor" && pitchRequested && (
                <Link
                  href={pitchStatus === "accepted" ? `/messages?to=${startup?.owner_id}` : "/pitch-requests"}
                  className="px-4 py-2 rounded-xl text-sm font-semibold border border-white/30 text-white hover:border-white transition-all"
                >
                  {pitchStatus === "accepted" ? "Message founder" : founderAsked && pitchStatus === "pending" ? "Answer" : "View request"}
                </Link>
              )}
              {profile?.role === "investor" &&
                (pitchRequested ? null : (
                  <button
                    onClick={() => setShowPitchModal(true)}
                    className="px-5 py-2 bg-primary text-on-primary rounded-xl text-sm font-semibold hover:bg-primary/90 transition-all flex items-center gap-2"
                  >
                    <Icon name="handshake" className="text-[18px]" />{" "}
                    Request pitch
                  </button>
                ))}
              {hiring && (
                <Link
                  href={opportunities.length === 1 ? `/opportunities/${opportunities[0].id}` : "#open-roles"}
                  onClick={() => setActiveTab("overview")}
                  className="inline-flex items-center rounded-xl bg-primary px-5 py-2 text-sm font-semibold text-on-primary"
                >
                  Join the team
                </Link>
              )}
              {isOwner ? (
                <Link href="/workspace/settings" className="inline-flex items-center rounded-xl bg-primary px-5 py-2 text-sm font-semibold text-on-primary">
                  Edit startup
                </Link>
              ) : (
                <button
                  onClick={handleFollow}
                  className={`px-5 py-2 rounded-xl text-sm font-semibold transition-all flex items-center gap-2 ${
                    isFollowing
                      ? "bg-white/10 text-white border border-white/10"
                      : hiring
                      ? "border border-white/30 text-white hover:border-white"
                      : "bg-primary text-on-primary hover:bg-primary/90"
                  }`}
                >
                  {followersCount > 0 && `${followersCount} `}{isFollowing ? "Following" : "Follow"}
                </button>
              )}
              <Link
                href={`/startup/${startup.slug}/journey`}
                className="px-4 py-2 rounded-xl text-sm font-semibold border border-white/30 text-white hover:border-white transition-all"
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
      </header>

      {/* Tabs */}
      <div className="mb-8 flex gap-7 overflow-x-auto border-b-2 border-white/15">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            aria-pressed={activeTab === tab.key}
            className={`-mb-0.5 min-h-12 whitespace-nowrap border-b-[3px] text-base font-semibold transition-colors ${
              activeTab === tab.key
                ? "border-sunshine text-white"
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
            <h2 className="mb-3 text-xl font-bold text-white">
              About {startup.name}
            </h2>
            <p className="max-w-[46rem] text-lg leading-relaxed text-on-surface">
              {startup.description ||
                `${startup.name} is an active ${startup.industry || "technology"} startup building on AlloySphere.`}
            </p>
          </section>

          {startup.website && (
            <section className="glass-panel p-6 rounded-2xl border border-white/10">
              <h2 className="mb-3 text-xl font-bold text-white">
                Website
              </h2>
              <a
                href={linkHref(startup.website)}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm text-white hover:underline inline-flex items-center gap-2"
              >
                <Icon name="language" className="text-[16px]" />{" "}
                {startup.website}
              </a>
            </section>
          )}

          {updates.length > 0 && (
            <section className="glass-panel p-6 rounded-2xl border border-white/10">
              <div className="flex items-baseline justify-between gap-4">
                <h2 className="text-xl font-bold text-white">Latest update</h2>
                <Link href={`/startup/${startup.slug}/journey`} className="shrink-0 text-[15px] font-medium underline underline-offset-4">
                  All updates
                </Link>
              </div>
              <h3 className="mt-3 max-w-[46rem] text-lg font-semibold">{updates[0].title}</h3>
              {updates[0].content && (
                <p className="mt-1 max-w-[46rem] whitespace-pre-line text-lg leading-relaxed text-on-surface">{updates[0].content}</p>
              )}
              <time dateTime={updates[0].created_at} className="mt-2 block text-[15px] text-on-surface-variant">
                {new Date(updates[0].created_at).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" })}
              </time>
            </section>
          )}

          {opportunities.length > 0 && (
            <section id="open-roles" className="scroll-mt-24 glass-panel p-6 rounded-2xl border border-white/10">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold text-white">
                  Open roles
                </h2>
                <Link
                  href={isOwner ? "/workspace/recruitment" : "/opportunities"}
                  className="text-sm text-on-surface-variant hover:text-white"
                >
                  {isOwner ? "Edit or delete roles" : "See all roles"}
                </Link>
              </div>
              <div className="border-t border-white/15">
                {opportunities.map((opp: any) => (
                  <div
                    key={opp.id}
                    className="flex flex-col justify-between gap-3 border-b border-white/15 py-4 last:border-b-0 sm:flex-row sm:items-center"
                  >
                    <div>
                      <h3 className="text-[17px] font-semibold text-white">
                        <Link
                          href={`/opportunities/${opp.id}`}
                          className="hover:underline"
                        >
                          {opp.title}
                        </Link>
                      </h3>
                      <p className="mt-0.5 text-[15px] text-on-surface-variant first-letter:uppercase">
                        {opp.commitment?.replace("_", " ")},{" "}
                        {opp.location || "Remote"}
                      </p>
                    </div>
                    <Link
                      href={`/opportunities/${opp.id}`}
                      className="inline-flex min-h-10 items-center justify-center self-start rounded-lg border border-white/30 px-4 text-sm font-semibold text-white transition-colors hover:border-white"
                    >
                      See role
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
          <h2 className="sr-only">Team members</h2>
          {members.length > 0 ? (
            members.map((m: any) => (
              <ProfileLink
                key={m.id}
                profileId={m.profile?.id || m.user_id}
                role={m.profile?.role}
                className="glass-panel p-5 rounded-xl border border-white/10 hover:border-white/20 transition-all flex items-center gap-4"
              >
                {m.profile?.avatar_url ? (
                  <OptimizedImage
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
                  <span className="text-xs font-bold text-on-surface-variant first-letter:uppercase">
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
          <h2 className="sr-only">Open roles</h2>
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
                      className={`text-xs px-2 py-1 rounded font-bold ${
                        opp.status === "open"
                          ? "bg-graphite text-cloud"
                          : "bg-white/5 text-on-surface-variant"
                      }`}
                    >
                      {opp.status}
                    </span>
                    {isOwner && (
                      <>
                        <Link href="/workspace/recruitment" className="inline-flex min-h-10 items-center px-2 text-sm font-semibold text-white hover:underline">
                          Edit
                        </Link>
                        <button
                          type="button"
                          onClick={() => deleteRole(opp)}
                          aria-label={`Delete ${opp.title}`}
                          className="min-h-10 px-2 text-sm font-semibold text-red-400 hover:underline"
                        >
                          Delete
                        </button>
                      </>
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
                    <span className="first-letter:uppercase">
                      {opp.commitment?.replace("_", " ")}
                    </span>
                    <span>{opp.location}</span>
                    {opp.equity_range && <span>{opp.equity_range} equity</span>}
                  </div>
                  <Link
                    href={`/opportunities/${opp.id}`}
                    className="px-4 py-1.5 bg-primary text-on-primary rounded-lg text-xs font-semibold hover:bg-primary/90"
                  >
                    See role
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
            <h2 className="text-lg font-bold text-white">Recent updates</h2>
            <Link
              href={`/startup/${startup.slug}/journey`}
              className="text-xs text-on-surface-variant hover:text-white"
            >
              See the full journey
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
                    {new Date(upd.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                  </span>
                </div>
                {upd.content && (
                  <p className="text-sm text-on-surface-variant leading-relaxed whitespace-pre-line">
                    {upd.content}
                  </p>
                )}
                {isOwner && (
                  <button
                    type="button"
                    onClick={() => removeUpdate(upd)}
                    className="mt-2 min-h-10 text-sm font-semibold text-red-400 hover:underline"
                  >
                    Remove from public page
                  </button>
                )}
              </div>
            ))}
          {otherPosts.length > 0 ? (
            otherPosts.map((post: any) => (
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
                      <OptimizedImage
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
                        {new Date(post.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                      </span>
                    </div>
                  </ProfileLink>
                </div>
                <p className="text-sm text-on-surface leading-relaxed">
                  {post.content}
                </p>
                <div className="flex items-center gap-4 mt-3 pt-3 border-t border-white/5 text-xs text-on-surface-variant">
                  <span className="flex items-center gap-1">
                    <Icon name="favorite" className="text-[14px]" />{" "}
                    {post.likes_count || 0}
                  </span>
                  <span className="flex items-center gap-1">
                    <Icon name="chat_bubble" className="text-[14px]" />{" "}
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

      <StartYourOwn />

      {/* Pitch Request Modal */}
      {!isOwner && (
        <p className="mt-10 border-t border-white/15 pt-4 text-sm text-on-surface-variant">
          Something wrong with this page?{" "}
          <ReportButton kind="startup" id={startup.id} what="this startup" className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4 hover:text-white" />
        </p>
      )}

      <Modal
        open={showPitchModal}
        onClose={() => setShowPitchModal(false)}
        title="Request a Pitch"
        size="lg"
      >
        <div className="space-y-4">
          <div className="glass-panel p-4 rounded-xl border border-white/5">
            <div className="text-sm font-medium text-white">{startup?.name}</div>
            <div className="text-xs text-on-surface-variant first-letter:uppercase">
              {startup?.industry}, {stageName(startup?.stage)}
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
              className="px-6 py-2 bg-primary text-on-primary rounded-xl text-sm font-semibold hover:bg-primary/90 disabled:opacity-50 transition-all"
            >
              {sendingPitch ? "Sending..." : "Send pitch request"}
            </button>
          </div>
        </div>
      </Modal>
    </>
  );
}
