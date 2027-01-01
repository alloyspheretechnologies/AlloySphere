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
import { takePendingRole } from "@/lib/talent/pending-role";
import { useLiveRefresh } from "@/hooks/use-live-refresh";

import { NextStep } from "@/components/home/next-step";
import { useSetupSteps } from "@/components/home/use-setup-steps";
import { Standing } from "@/components/home/ledger";
import {
  CommunityList,
  FounderLists,
  InvestorLists,
  TalentLists,
  founderFacts,
  investorFacts,
  talentFacts,
  type FounderBoard,
  type InvestorBoard,
  type TalentBoard,
} from "@/components/home/role-board";

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export default function HomePage() {
  const router = useRouter();
  const { isAuthenticated, role, onboardingComplete, loading: authLoading } = useAuthStore();
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<any>(null);

  const [founder, setFounder] = useState<FounderBoard | null>(null);
  const [talent, setTalent] = useState<TalentBoard | null>(null);
  const [investor, setInvestor] = useState<InvestorBoard | null>(null);
  const [posts, setPosts] = useState<any[]>([]);
  const { steps, hidden, hide } = useSetupSteps(role ?? "", profile);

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

      const { data: latest } = await supabase
        .from("posts")
        .select("id, content, created_at, author:profiles!posts_author_id_fkey(name), startup:startups!posts_startup_id_fkey(name)")
        .order("created_at", { ascending: false })
        .limit(3);
      setPosts(latest || []);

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
        const [appsRes, oppsRes, frRes, docsRes, membersRes, pitchRes, drRes, waitingRes] = await Promise.all([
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
          supabase
            .from("applications")
            .select("id", { count: "exact", head: true })
            .eq("startup_id", myStartup.id)
            .in("status", ["applied", "reviewing"]),
        ]);
        const apps = appsRes.data || [];
        const { score } = investorReadiness({
          startup: myStartup,
          fundraising: frRes.data,
          documents: docsRes.data,
          teamSize: Math.max(membersRes.data?.length ?? 1, myStartup.team_size || 1),
        });

        setFounder({
          publicPage: myStartup.visibility === "public" && myStartup.status === "active" ? { slug: myStartup.slug, name: myStartup.name } : null,
          raising: !!frRes.data || (docsRes.data?.length ?? 0) > 0,
          roles: oppsRes.data || [],
          openRoles: oppsRes.count,
          toReview: waitingRes.count ?? 0,
          applications: apps,
          readiness: score,
          investorRequests: pitchRes.count ?? 0,
          dataRoomRequests: drRes.count ?? 0,
        });
      }
    }

    if (role === "talent") {
      const { data: apps } = await applicationService.getMyApplications(prof.id, { pageSize: 50 });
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
        { exclude: applied, limit: 5 }
      );

      setTalent({
        applications: apps || [],
        accepted: (apps || []).filter((a: any) => a.status === "accepted").length,
        inProgress: (apps || []).filter((a: any) => ["applied", "reviewing", "interview"].includes(a.status)).length,
        saved: savedIds.size,
        openRoles: opps?.length ?? 0,
        hasSkills: (prof.skills || []).length > 0,
        personalised,
        matches: matches.map((m) => ({ ...m.role, matchedSkills: m.matchedSkills })),
      });
    }

    if (role === "investor") {
      const [{ count: saved }, { count: intros }, { data: ranked }] = await Promise.all([
        supabase.from("saved_startups").select("id", { count: "exact", head: true }).eq("user_id", prof.id),
        supabase
          .from("pitch_requests")
          .select("id", { count: "exact", head: true })
          .eq("investor_id", prof.id)
          .eq("initiated_by", "founder")
          .eq("status", "pending"),
        startupService.getTrendingStartups({ pageSize: 5 }),
      ]);
      let startups = (ranked || []).map((r: any) => r.startup).filter(Boolean);
      // Rankings are worked out later than startups are added.
      if (!startups.length) startups = (await startupService.listStartups({ pageSize: 5 })).data || [];
      setInvestor({
        shortlisted: saved || 0,
        intros: intros || 0,
        startups,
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
      // Someone who signed in to apply for a role goes back to it.
      const wanted = takePendingRole();
      if (wanted) {
        router.push(`/jobs?apply=${wanted}`);
        return;
      }
      loadAllData();
    }
  }, [isAuthenticated, role, onboardingComplete]);

  useLiveRefresh(() => {
    if (profile) return loadAllData();
  });

  if (!onboardingComplete || !role) return null;

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-8 h-8 border-2 border-white/20 border-t-white rounded-full animate-spin" />
      </div>
    );
  }

  const facts = founder ? founderFacts(founder) : talent ? talentFacts(talent) : investor ? investorFacts(investor) : null;
  const firstName = profile?.name?.split(" ")[0];

  return (
    <div className="space-y-10 pb-6 md:space-y-14">
      <div className="space-y-7 md:space-y-9">
        <header>
          <h1 className="display text-[clamp(2.2rem,5vw,4rem)]">
            {getGreeting()}
            {firstName ? `, ${firstName}` : ""}
          </h1>
          {facts && <Standing facts={facts} />}
        </header>
        <NextStep role={role} steps={hidden ? [] : steps} onHide={hide} />
      </div>
      {founder && <FounderLists board={founder} />}
      {talent && <TalentLists board={talent} />}
      {investor && <InvestorLists board={investor} />}
      <CommunityList posts={posts} />
    </div>
  );
}
