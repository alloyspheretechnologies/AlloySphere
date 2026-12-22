"use client";

import Link from "next/link";
import { compensationSummary } from "@/lib/talent/compensation";
import { NumberKey } from "./number-key";

interface RoleWidgetsProps {
  role: string;
  founderData?: {
    startupName: string;
    applicationsReceived: number;
    pendingApplications: number;
    openRoles: number;
    /** Investor-readiness score, 0-100. */
    readinessScore: number;
    /** Investor pitch requests waiting for the founder's answer. */
    pendingInvestorRequests: number;
    /** Data room access requests waiting for the founder's answer. */
    pendingDataRoomRequests: number;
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
    raisingCount: number;
    pendingIntroRequests: number;
    preferredStages: string[];
  };
}

const grid = "grid grid-cols-2 gap-3 md:gap-4 xl:grid-cols-4";

/** Something is waiting for an answer. Shown above the numbers, because it comes first. */
function Waiting({ href, children }: { href: string; children: string }) {
  return (
    <Link
      href={href}
      className="flex min-h-14 items-center justify-between gap-4 rounded-2xl bg-sunshine px-5 py-3 font-semibold text-graphite"
    >
      {children}
      <span aria-hidden="true" className="material-symbols-outlined">chevron_right</span>
    </Link>
  );
}

const waitingText = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many} waiting for your answer`;

export default function HomeRoleWidgets({ role, founderData, talentData, investorData }: RoleWidgetsProps) {
  if (role === "founder" && founderData) {
    return (
      <section aria-label="Your startup" className="space-y-3 md:space-y-4">
        {founderData.pendingInvestorRequests > 0 && (
          <Waiting href="/pitch-requests">{waitingText(founderData.pendingInvestorRequests, "investor request", "investor requests")}</Waiting>
        )}
        {founderData.pendingDataRoomRequests > 0 && (
          <Waiting href="/workspace/data-room">
            {waitingText(founderData.pendingDataRoomRequests, "data room request", "data room requests")}
          </Waiting>
        )}
        <div className={grid}>
          <NumberKey label="Applications to review" value={founderData.pendingApplications} art="applications" href="/workspace/recruitment" />
          <NumberKey label="Open roles" value={founderData.openRoles} art="work" href="/workspace/recruitment" />
          <NumberKey label="Ready for investors" value={`${founderData.readinessScore}%`} art="growth" href="/workspace/fundraising" />
          <NumberKey label="Investor requests" value={founderData.pendingInvestorRequests} art="requests" href="/pitch-requests" />
        </div>
      </section>
    );
  }

  if (role === "talent" && talentData) {
    return (
      <section aria-label="Your applications" className="space-y-4 md:space-y-6">
        <div className={grid}>
          <NumberKey label="Applications sent" value={talentData.totalApplications} art="applications" href="/applications" />
          <NumberKey label="In progress" value={talentData.pendingApplications} art="messages" href="/applications" />
          <NumberKey label="Accepted" value={talentData.acceptedApplications} art="team" href="/applications" />
          <NumberKey label="Saved roles" value={talentData.savedCount} art="shortlist" href="/jobs" />
        </div>
        <div className="glass-panel rounded-3xl p-5 md:p-7">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-xl font-bold">{talentData.personalised ? "Roles that match your skills" : "Newest roles"}</h2>
            {!talentData.hasSkills && (
              <Link href="/profile" className="text-sm text-white underline underline-offset-4">
                Add your skills for matches
              </Link>
            )}
          </div>
          {talentData.recommendedOpportunities.length > 0 ? (
            <ul>
              {talentData.recommendedOpportunities.slice(0, 3).map((opp: any) => (
                <li key={opp.id} className="border-t border-white/10">
                  <Link href={`/opportunities/${opp.id}`} className="group flex items-center justify-between gap-4 py-4">
                    <span className="min-w-0">
                      <span className="block text-lg font-semibold underline-offset-4 group-hover:underline">{opp.title}</span>
                      <span className="block text-sm text-on-surface-variant">
                        {[opp.startup_name, opp.commitment?.replace("_", " "), compensationSummary(opp).label].filter(Boolean).join(", ").replace(/^./, (c: string) => c.toUpperCase())}
                      </span>
                      {opp.matchedSkills?.length > 0 && (
                        <span className="block text-sm">You have {opp.matchedSkills.slice(0, 3).join(", ")}</span>
                      )}
                    </span>
                    <span aria-hidden="true" className="material-symbols-outlined shrink-0 transition-transform group-hover:translate-x-1">
                      chevron_right
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-on-surface-variant">
              You&apos;ve applied to every open role. New roles show up here as startups post them.
            </p>
          )}
        </div>
      </section>
    );
  }

  if (role === "investor" && investorData) {
    return (
      <section aria-label="Your deal flow" className="space-y-3 md:space-y-4">
        {investorData.pendingIntroRequests > 0 && (
          <Waiting href="/pitch-requests">{waitingText(investorData.pendingIntroRequests, "founder intro", "founder intros")}</Waiting>
        )}
        <div className={grid}>
          <NumberKey label="On your shortlist" value={investorData.watchlistCount} art="shortlist" href="/shortlist" />
          <NumberKey label="Startups raising now" value={investorData.raisingCount} art="growth" href="/discover" />
          <NumberKey label="Startups to browse" value={investorData.dealFlowCount} art="discover" href="/discover" />
          <NumberKey label="Founder intros" value={investorData.pendingIntroRequests} art="requests" href="/pitch-requests" />
        </div>
      </section>
    );
  }

  return null;
}
