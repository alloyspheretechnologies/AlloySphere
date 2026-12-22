"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/lib/store/useAuthStore";
import { profileService } from "@/lib/services/profile.service";
import { startupService } from "@/lib/services/startup.service";
import { applicationService } from "@/lib/services/application.service";
import { opportunityService } from "@/lib/services/opportunity.service";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { recommendRoles } from "@/lib/talent/matching";
import { workflowService } from "@/lib/services/workflow.service";
import { fundraisingService } from "@/lib/services/fundraising.service";
import { investorReadiness } from "@/lib/fundraising";
import { takePendingInvite } from "@/lib/trust/pending-invite";

import HomeEcosystemStats from "@/components/home/home-ecosystem-stats";
import HomeTrendingStartups from "@/components/home/home-trending-startups";
import HomeEcosystemFeed from "@/components/home/home-ecosystem-feed";
import HomeRoleWidgets from "@/components/home/home-role-widgets";
import HomeActivityStream from "@/components/home/home-activity-stream";
import HomeTopContributors from "@/components/home/home-top-contributors";
import { FirstRunChecklist } from "@/components/home/first-run-checklist";

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

// Kept outside the component: it runs inside the async data loader, not during render.
function daysAgoISO(days: number) {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
}

export default function HomePage() {
  const router = useRouter();
  const { isAuthenticated, role, onboardingComplete, user, loading: authLoading } = useAuthStore();
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<any>(null);

  // Ecosystem data
  const [ecosystemStats, setEcosystemStats] = useState({
    totalStartups: 0, totalMembers: 0, totalInvestors: 0,
    activeProjects: 0, applicationsThisWeek: 0, totalOpportunities: 0,
  });
  const [trendingStartups, setTrendingStartups] = useState<any[]>([]);
  const [feedPosts, setFeedPosts] = useState<any[]>([]);
  const [activities, setActivities] = useState<any[]>([]);
  const [topContributors, setTopContributors] = useState<any[]>([]);

  // Role-specific data
  const [founderData, setFounderData] = useState<any>(null);
  const [talentData, setTalentData] = useState<any>(null);
  const [investorData, setInvestorData] = useState<any>(null);

  useEffect(() => {
    // Before the session check finishes everyone looks signed out.
    if (authLoading) return;
    if (!isAuthenticated) {
      router.push("/login");
    } else if (!role) {
      router.push("/role-selection");
    } else if (!onboardingComplete) {
      router.push("/onboarding");
    }
  }, [authLoading, isAuthenticated, role, onboardingComplete, router]);

  const loadAllData = async () => {
    try {
      const supabase = getSupabaseBrowserClient();
      const { data: prof } = await profileService.getCurrentProfile();
      setProfile(prof);

      // ---- Ecosystem Stats ----
      const [
        { count: startupCount },
        { count: memberCount },
        { count: investorCount },
        { count: opportunityCount },
      ] = await Promise.all([
        supabase.from("startups").select("*", { count: "exact", head: true }).eq("status", "active"),
        supabase.from("profiles").select("*", { count: "exact", head: true }),
        supabase.from("profiles").select("*", { count: "exact", head: true }).eq("role", "investor"),
        supabase.from("opportunities").select("*", { count: "exact", head: true }).eq("status", "open"),
      ]);

      // Applications this week
      const weekAgo = daysAgoISO(7);
      const { count: appWeekCount } = await supabase
        .from("applications").select("*", { count: "exact", head: true })
        .gte("applied_at", weekAgo);

      setEcosystemStats({
        totalStartups: startupCount || 0,
        totalMembers: memberCount || 0,
        totalInvestors: investorCount || 0,
        activeProjects: 0,
        applicationsThisWeek: appWeekCount || 0,
        totalOpportunities: opportunityCount || 0,
      });

      // ---- Trending Startups ----
      const { data: trending } = await startupService.getTrendingStartups({ pageSize: 6 });
      const startups = trending.map((t: any) => ({
        ...t.startup,
        score: t.score,
        rank_position: t.rank_position
      }));
      setTrendingStartups(startups || []);

      // ---- Community Feed ----
      const { data: posts } = await supabase
        .from("posts")
        .select("*, author:profiles!posts_author_id_fkey(name, avatar_url, headline), startup:startups!posts_startup_id_fkey(name, slug)")
        .order("created_at", { ascending: false })
        .limit(5);
      setFeedPosts(posts || []);

      // ---- Activity Stream ----
      const { data: activityData } = await supabase
        .from("activity_logs")
        .select("*, profile:profiles!activity_logs_user_id_fkey(name, avatar_url)")
        .order("created_at", { ascending: false })
        .limit(10);
      setActivities(
        (activityData || []).map((a: any) => ({
          ...a,
          user_name: a.profile?.name,
          user_avatar: a.profile?.avatar_url,
        }))
      );

      // ---- Top Contributors ----
      const { data: contributors } = await supabase
        .from("profiles")
        .select("id, name, avatar_url, headline, role, skills")
        .order("created_at", { ascending: true })
        .limit(5);
      setTopContributors(
        (contributors || []).map((c: any) => ({ ...c, contributions: 0 }))
      );

      // ---- Role-specific Data ----
      if (prof) {
        await loadRoleData(prof, supabase);
      }
    } catch (e) {
      console.error("Home data load error:", e);
    } finally {
      setLoading(false);
    }
  };

  const loadRoleData = async (prof: any, supabase: any) => {
    if (role === "founder") {
      const { startup: myStartup } = await workflowService.getWorkspaceContext(prof.id);
      if (myStartup && myStartup.owner_id === prof.id) {
        const [appsRes, oppsRes, frRes, docsRes, membersRes, pitchRes, drRes] = await Promise.all([
          applicationService.getStartupApplications(myStartup.id, { pageSize: 50 }),
          opportunityService.listOpportunities({ startupId: myStartup.id }),
          fundraisingService.get(myStartup.id),
          fundraisingService.listDocuments(myStartup.id),
          startupService.getMembers(myStartup.id),
          supabase
            .from("pitch_requests")
            .select("id", { count: "exact", head: true })
            .eq("founder_id", prof.id)
            .eq("initiated_by", "investor")
            .eq("status", "pending"),
          supabase
            .from("data_room_requests")
            .select("id", { count: "exact", head: true })
            .eq("startup_id", myStartup.id)
            .eq("status", "pending"),
        ]);
        const apps = appsRes.data || [];
        const pendingApps = apps.filter((a: any) => a.status === "applied" || a.status === "reviewing").length;
        const { score } = investorReadiness({
          startup: myStartup,
          fundraising: frRes.data,
          documents: docsRes.data,
          teamSize: Math.max(membersRes.data?.length ?? 1, myStartup.team_size || 1),
        });

        setFounderData({
          startupName: myStartup.name,
          applicationsReceived: apps.length,
          pendingApplications: pendingApps,
          openRoles: oppsRes.data?.length || 0,
          readinessScore: score,
          pendingInvestorRequests: pitchRes.count ?? 0,
          pendingDataRoomRequests: drRes.count ?? 0,
        });
      }
    }

    if (role === "talent") {
      const { data: apps, count: myAppCount } = await applicationService.getMyApplications(prof.id, { pageSize: 50 });
      // Score every open role against the person's skills instead of
      // showing the newest three. Roles they've applied to are left out.
      const [{ data: opps }, { data: savedIds }] = await Promise.all([
        opportunityService.listOpportunities({ pageSize: 100 }),
        opportunityService.getSavedOpportunityIds(prof.id),
      ]);
      const applied = new Set<string>((apps || []).map((a: any) => a.opportunity_id));
      const { matches, personalised } = recommendRoles(
        opps || [],
        { skills: prof.skills || [], headline: prof.headline },
        { exclude: applied, limit: 3 }
      );

      setTalentData({
        totalApplications: myAppCount || apps?.length || 0,
        acceptedApplications: (apps || []).filter((a: any) => a.status === "accepted").length,
        pendingApplications: (apps || []).filter((a: any) => ["applied", "reviewing", "interview"].includes(a.status)).length,
        savedCount: savedIds.size,
        hasSkills: (prof.skills || []).length > 0,
        personalised,
        recommendedOpportunities: matches.map((m) => ({ ...m.role, matchedSkills: m.matchedSkills, matchScore: m.score })),
      });
    }

    if (role === "investor") {
      const { data: saved } = await supabase
        .from("saved_startups").select("id")
        .eq("user_id", prof.id);
      const { data: ip } = await supabase
        .from("investor_profiles").select("*")
        .eq("user_id", prof.id).maybeSingle();
      const [{ count: dealFlow }, { count: raising }, { count: intros }] = await Promise.all([
        supabase.from("startups").select("id", { count: "exact", head: true }).eq("status", "active").eq("visibility", "public"),
        supabase.from("startup_fundraising").select("startup_id", { count: "exact", head: true }).eq("is_raising", true),
        supabase
          .from("pitch_requests")
          .select("id", { count: "exact", head: true })
          .eq("investor_id", prof.id)
          .eq("initiated_by", "founder")
          .eq("status", "pending"),
      ]);

      setInvestorData({
        watchlistCount: saved?.length || 0,
        portfolioCount: ip?.portfolio_count || 0,
        dealFlowCount: dealFlow || 0,
        raisingCount: raising || 0,
        pendingIntroRequests: intros || 0,
        preferredStages: ip?.preferred_stages || [],
      });
    }
  };

  useEffect(() => {
    if (isAuthenticated && role && onboardingComplete) {
      // Someone who signed up from a team invite link goes back to it.
      const invite = takePendingInvite();
      if (invite) {
        router.push(`/join/${invite}`);
        return;
      }
      loadAllData();
    }
  }, [isAuthenticated, role, onboardingComplete]);

  if (!onboardingComplete || !role) return null;

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-8 h-8 border-2 border-white/20 border-t-white rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="w-full max-w-[1600px] mx-auto animate-in fade-in duration-500 pb-12">
      {/* Hero */}
      <header className="mb-5 md:mb-8">
        <h1 className="text-2xl md:text-3xl font-bold text-on-surface">
          {getGreeting()}, {profile?.name?.split(" ")[0] || user?.user_metadata?.name?.split(" ")[0] || "User"}{" "}
          <span className="inline-block animate-bounce">👋</span>
        </h1>
        <p className="text-sm md:text-base text-on-surface-variant mt-1 md:mt-2">
          Here&apos;s what&apos;s happening across the AlloySphere ecosystem.
        </p>
      </header>

      {/* First-run checklist (hides itself when everything is done) */}
      {profile && (
        <div className="mb-5 md:mb-8">
          <FirstRunChecklist role={role} profile={profile} />
        </div>
      )}

      {/* Ecosystem Stats */}
      <div className="mb-5 md:mb-8">
        <HomeEcosystemStats stats={ecosystemStats} />
      </div>

      {/* Role-specific Widgets */}
      <div className="mb-5 md:mb-8">
        <HomeRoleWidgets
          role={role}
          founderData={founderData}
          talentData={talentData}
          investorData={investorData}
        />
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 md:gap-6">
        {/* Left Column — Feed + Startups */}
        <div className="lg:col-span-8 flex flex-col gap-4 md:gap-6">
          <HomeTrendingStartups startups={trendingStartups} />
          <HomeEcosystemFeed posts={feedPosts} />
        </div>

        {/* Right Column — Activity + Contributors */}
        <div className="lg:col-span-4 flex flex-col gap-4 md:gap-6">
          <HomeActivityStream activities={activities} />
          <HomeTopContributors contributors={topContributors} />
        </div>
      </div>
    </div>
  );
}
