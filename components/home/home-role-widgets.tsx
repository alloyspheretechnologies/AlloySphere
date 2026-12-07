"use client";

import Link from "next/link";
import { compensationSummary } from "@/lib/talent/compensation";

interface RoleWidgetsProps {
  role: string;
  founderData?: {
    startupName: string;
    applicationsReceived: number;
    pendingApplications: number;
    openRoles: number;
    completedTasks: number;
    totalTasks: number;
  };
  talentData?: {
    totalApplications: number;
    acceptedApplications: number;
    pendingApplications: number;
    savedCount: number;
    hasSkills: boolean;
    /** True when the list is ranked on the person's skills, false when it's newest roles. */
    personalised: boolean;
    recommendedOpportunities: any[];
  };
  investorData?: {
    watchlistCount: number;
    portfolioCount: number;
    dealFlowCount: number;
    preferredStages: string[];
  };
}

export default function HomeRoleWidgets({ role, founderData, talentData, investorData }: RoleWidgetsProps) {
  if (role === "founder" && founderData) {
    return (
      <div className="glass-panel p-4 md:p-6 rounded-2xl border border-white/10">
        <h3 className="text-lg font-bold text-white flex items-center gap-2 mb-5">
          <span className="material-symbols-outlined text-on-surface-variant">dashboard_customize</span>
          Your Startup
        </h3>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 md:gap-3 mb-4">
          <div className="p-3 bg-white/[0.02] border border-white/5 rounded-xl">
            <div className="text-xs text-on-surface-variant uppercase mb-1">Applications</div>
            <div className="text-xl font-bold text-white">{founderData.applicationsReceived}</div>
          </div>
          <div className="p-3 bg-white/[0.02] border border-white/5 rounded-xl">
            <div className="text-xs text-on-surface-variant uppercase mb-1">Pending</div>
            <div className="text-xl font-bold text-amber-400">{founderData.pendingApplications}</div>
          </div>
          <div className="p-3 bg-white/[0.02] border border-white/5 rounded-xl">
            <div className="text-xs text-on-surface-variant uppercase mb-1">Open Roles</div>
            <div className="text-xl font-bold text-white">{founderData.openRoles}</div>
          </div>
          <div className="p-3 bg-white/[0.02] border border-white/5 rounded-xl">
            <div className="text-xs text-on-surface-variant uppercase mb-1">Tasks Done</div>
            <div className="text-xl font-bold text-emerald-400">{founderData.completedTasks}/{founderData.totalTasks}</div>
          </div>
        </div>
        <div className="flex gap-2">
          <Link href="/workspace" className="flex-1 py-2 md:py-2.5 border border-white/10 rounded-xl text-xs md:text-sm text-white hover:bg-white/5 transition-colors text-center font-medium">
            Open Workspace
          </Link>
          <Link href="/workspace/recruitment" className="flex-1 py-2 md:py-2.5 border border-white/10 rounded-xl text-xs md:text-sm text-white hover:bg-white/5 transition-colors text-center font-medium">
            Review Applicants
          </Link>
          <Link href="/pitch-requests" className="flex-1 py-2 md:py-2.5 border border-white/10 rounded-xl text-xs md:text-sm text-white hover:bg-white/5 transition-colors text-center font-medium">
            Pitch Requests
          </Link>
        </div>
      </div>
    );
  }

  if (role === "talent" && talentData) {
    return (
      <div className="glass-panel p-4 md:p-6 rounded-2xl border border-white/10">
        <h3 className="text-lg font-bold text-white flex items-center gap-2 mb-5">
          <span className="material-symbols-outlined text-on-surface-variant">dashboard_customize</span>
          Your Activity
        </h3>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 md:gap-3 mb-4">
          <div className="p-3 bg-white/[0.02] border border-white/5 rounded-xl">
            <div className="text-xs text-on-surface-variant uppercase mb-1">Applications</div>
            <div className="text-xl font-bold text-white">{talentData.totalApplications}</div>
          </div>
          <div className="p-3 bg-white/[0.02] border border-white/5 rounded-xl">
            <div className="text-xs text-on-surface-variant uppercase mb-1">Accepted</div>
            <div className="text-xl font-bold text-emerald-400">{talentData.acceptedApplications}</div>
          </div>
          <div className="p-3 bg-white/[0.02] border border-white/5 rounded-xl">
            <div className="text-xs text-on-surface-variant uppercase mb-1">In progress</div>
            <div className="text-xl font-bold text-amber-400">{talentData.pendingApplications}</div>
          </div>
          <Link href="/jobs" className="p-3 bg-white/[0.02] border border-white/5 rounded-xl hover:bg-white/5 transition-colors">
            <div className="text-xs text-on-surface-variant uppercase mb-1">Saved roles</div>
            <div className="text-xl font-bold text-white">{talentData.savedCount}</div>
          </Link>
        </div>
        <div className="mt-4 pt-4 border-t border-white/5">
          <div className="flex items-baseline justify-between gap-2 mb-3">
            <div className="text-xs text-on-surface-variant uppercase tracking-wider font-semibold">
              {talentData.personalised ? "Recommended for you" : "Newest roles"}
            </div>
            {!talentData.hasSkills && (
              <Link href="/profile" className="text-[11px] text-primary hover:underline">
                Add your skills for matches
              </Link>
            )}
          </div>
          {talentData.recommendedOpportunities.length > 0 ? (
            <div className="space-y-2">
              {talentData.recommendedOpportunities.slice(0, 3).map((opp: any) => {
                const comp = compensationSummary(opp);
                return (
                  <Link key={opp.id} href={`/opportunities/${opp.id}`}
                    className="flex items-center justify-between gap-3 p-3 bg-white/[0.02] border border-white/5 rounded-xl hover:bg-white/5 transition-colors">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-xs font-bold text-white shrink-0">
                        {(opp.startup_name || "S").charAt(0)}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-white truncate">{opp.title}</div>
                        <div className="text-[11px] text-on-surface-variant truncate">
                          {opp.startup_name} • <span className="capitalize">{opp.commitment?.replace("_", " ")}</span> • {comp.label}
                        </div>
                        {opp.matchedSkills?.length > 0 && (
                          <div className="text-[11px] text-emerald-300 truncate">
                            You have {opp.matchedSkills.slice(0, 3).join(", ")}
                          </div>
                        )}
                      </div>
                    </div>
                    <span className="material-symbols-outlined text-on-surface-variant/50 text-[16px] shrink-0">arrow_forward</span>
                  </Link>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-on-surface-variant">
              You&apos;ve applied to every open role. New roles show up here as startups post them.
            </p>
          )}
        </div>
        <div className="flex gap-2 mt-4">
          <Link href="/jobs" className="flex-1 py-2 md:py-2.5 border border-white/10 rounded-xl text-xs md:text-sm text-white hover:bg-white/5 transition-colors text-center font-medium">
            Browse Opportunities
          </Link>
          <Link href="/applications" className="flex-1 py-2 md:py-2.5 border border-white/10 rounded-xl text-xs md:text-sm text-white hover:bg-white/5 transition-colors text-center font-medium">
            My Applications
          </Link>
        </div>
      </div>
    );
  }

  if (role === "investor" && investorData) {
    return (
      <div className="glass-panel p-4 md:p-6 rounded-2xl border border-white/10">
        <h3 className="text-lg font-bold text-white flex items-center gap-2 mb-5">
          <span className="material-symbols-outlined text-on-surface-variant">dashboard_customize</span>
          Investment Overview
        </h3>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-2 md:gap-3 mb-4">
          <div className="p-3 bg-white/[0.02] border border-white/5 rounded-xl">
            <div className="text-xs text-on-surface-variant uppercase mb-1">Watchlist</div>
            <div className="text-xl font-bold text-white">{investorData.watchlistCount}</div>
          </div>
          <div className="p-3 bg-white/[0.02] border border-white/5 rounded-xl">
            <div className="text-xs text-on-surface-variant uppercase mb-1">Portfolio</div>
            <div className="text-xl font-bold text-white">{investorData.portfolioCount}</div>
          </div>
          <div className="p-3 bg-white/[0.02] border border-white/5 rounded-xl">
            <div className="text-xs text-on-surface-variant uppercase mb-1">Deal Flow</div>
            <div className="text-xl font-bold text-white">{investorData.dealFlowCount}</div>
          </div>
        </div>
        {investorData.preferredStages.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mb-4">
            {investorData.preferredStages.map((stage: string) => (
              <span key={stage} className="bg-white/5 text-on-surface-variant px-2 py-0.5 rounded text-[10px] font-medium border border-white/5 capitalize">
                {stage.replace("_", " ")}
              </span>
            ))}
          </div>
        )}
        <div className="flex gap-2">
          <Link href="/discover" className="flex-1 py-2 md:py-2.5 border border-white/10 rounded-xl text-xs md:text-sm text-white hover:bg-white/5 transition-colors text-center font-medium">
            Discover Startups
          </Link>
          <Link href="/pitch-requests" className="flex-1 py-2 md:py-2.5 border border-white/10 rounded-xl text-xs md:text-sm text-white hover:bg-white/5 transition-colors text-center font-medium">
            My Pitch Requests
          </Link>
        </div>
      </div>
    );
  }

  return null;
}
