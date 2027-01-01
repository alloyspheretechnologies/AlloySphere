"use client";

import { Icon } from "@/components/ui/icon";
import { AppHeader } from "@/components/layout/app-header";
import { useEffect, useState } from "react";
import Link from "next/link";
import { applicationService } from "@/lib/services/application.service";
import { profileService } from "@/lib/services/profile.service";
import { toast } from "@/components/shared/toast";
import { useLiveRefresh } from "@/hooks/use-live-refresh";
import {
  STATUS_COPY,
  daysSince,
  needsNudge,
  waitingLabel,
  type AppStatus,
} from "@/lib/talent/application-status";

export default function ApplicationsPage() {
  const [applications, setApplications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");
  const [withdrawingId, setWithdrawingId] = useState<string | null>(null);

  const loadData = async () => {
    try {
      const { data: profile } = await profileService.getCurrentProfile();
      if (!profile) return;
      const { data: apps, error } = await applicationService.getMyApplications(profile.id, { pageSize: 50 });
      if (error) {
        toast.error("Failed to load applications. Please refresh and try again.");
        return;
      }
      setApplications(apps || []);
    } catch (e) {
      console.error(e);
      toast.error("Unable to load applications right now.");
    } finally { setLoading(false); }
  };

  useEffect(() => { loadData(); }, []);
  useLiveRefresh(loadData);

  const handleWithdraw = async (appId: string) => {
    if (withdrawingId) return;
    if (!confirm("Withdraw this application? You can apply again while the role is open.")) return;
    setWithdrawingId(appId);
    try {
      const { error } = await applicationService.withdraw(appId);
      if (error) {
        toast.error("Failed to withdraw application. Please try again.");
      } else {
        toast.success("Application withdrawn.");
        await loadData();
      }
    } catch {
      toast.error("Network error while withdrawing application.");
    } finally {
      setWithdrawingId(null);
    }
  };

  const filtered = filter === "all" ? applications : applications.filter((a) => a.status === filter);

  const statusConfig: Record<string, { bg: string; text: string }> = {
    applied: { bg: "bg-white/5", text: "text-on-surface-variant" },
    reviewing: { bg: "bg-white/15", text: "text-white" },
    interview: { bg: "bg-sunshine", text: "text-graphite" },
    accepted: { bg: "bg-graphite", text: "text-cloud" },
    rejected: { bg: "bg-red-500/20", text: "text-red-400" },
    withdrawn: { bg: "bg-white/5", text: "text-on-surface-variant" },
  };

  const nudgeCount = applications.filter((a) => needsNudge(a)).length;

  if (loading) return <div className="flex items-center justify-center py-20"><div className="w-8 h-8 border-2 border-white/20 border-t-white rounded-full animate-spin" /></div>;

  return (
    <div className="w-full animate-in fade-in">
      <AppHeader title="My applications" lead="See where each application stands and what to do next." art="applications" />

      {nudgeCount > 0 && (
        <div className="glass-panel p-4 rounded-xl border border-primary/30 mb-6 flex gap-3 items-start">
          <Icon name="schedule" className="text-primary text-[20px]" />
          <p className="text-sm text-on-surface-variant">
            <span className="text-white font-semibold">
              {nudgeCount} {nudgeCount === 1 ? "application has" : "applications have"} waited more than a week.
            </span>{" "}
            Early-stage founders are busy, and a short, friendly message often gets a reply. Use &ldquo;Message founder&rdquo; below
            to ask where things stand.
          </p>
        </div>
      )}

      <div className="flex gap-2 mb-6 flex-wrap">
        {["all", "applied", "reviewing", "interview", "accepted", "rejected", "withdrawn"].map((s) => (
          <button key={s} onClick={() => setFilter(s)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all first-letter:uppercase ${
              filter === s ? "bg-graphite text-cloud border-graphite" : "bg-surface-container-high border-white/10 text-on-surface-variant hover:border-white/20"
            }`}>
            {s === "all" ? `All (${applications.length})` : `${STATUS_COPY[s as AppStatus].label} (${applications.filter(a => a.status === s).length})`}
          </button>
        ))}
      </div>

      {filtered.length > 0 ? (
        <div>
          {filtered.map((app: any) => {
            const cfg = statusConfig[app.status] || statusConfig.applied;
            const copy = STATUS_COPY[app.status as AppStatus] || STATUS_COPY.applied;
            const lastMove = app.reviewed_at || app.applied_at;
            const nudge = needsNudge(app);
            return (
              <div key={app.id} className="border-b border-white/15 py-7 first:border-t-2 first:border-t-white">
                <div className="flex flex-col md:flex-row justify-between md:items-center gap-4">
                  <div className="flex gap-4 items-center">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-graphite text-xl font-bold text-cloud">
                      {(app.startup_name || "S").charAt(0)}
                    </div>
                    <div>
                      <h3 className="text-xl font-semibold text-white">{app.opportunity_title || "Role"}</h3>
                      <p className="text-sm text-on-surface-variant">
                        {app.startup_slug ? (
                          <Link href={`/startup/${app.startup_slug}`} className="hover:underline text-white/80">{app.startup_name || "Startup"}</Link>
                        ) : (
                          app.startup_name || "Startup"
                        )}, applied {waitingLabel(daysSince(app.applied_at))}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <span className={`text-xs px-3 py-1 rounded font-bold ${cfg.bg} ${cfg.text}`}>{copy.label}</span>
                    {app.status === "accepted" && (
                      <Link href="/workspace" className="inline-flex min-h-10 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-on-primary">
                        Open team workspace
                      </Link>
                    )}
                    {app.startup_owner_id && app.status !== "withdrawn" && (
                      <Link
                        href={`/messages?to=${app.startup_owner_id}`}
                        className={`inline-flex min-h-10 items-center rounded-lg border px-4 text-sm font-semibold text-white hover:border-white ${nudge ? "border-white" : "border-white/30"}`}
                      >
                        Message founder
                      </Link>
                    )}
                    {app.status === "withdrawn" && app.opportunity_status === "open" && (
                      <Link
                        href={`/jobs?apply=${app.opportunity_id}`}
                        className="inline-flex min-h-10 items-center rounded-lg border border-white/30 px-4 text-sm font-semibold text-white hover:border-white"
                      >
                        Apply again
                      </Link>
                    )}
                    {(app.status === "applied" || app.status === "reviewing" || app.status === "interview") && (
                      <button
                        type="button"
                        onClick={() => handleWithdraw(app.id)}
                        disabled={withdrawingId === app.id}
                        className="min-h-10 px-2 text-sm font-semibold text-on-surface-variant underline-offset-4 hover:text-white hover:underline disabled:opacity-50"
                      >
                        {withdrawingId === app.id ? "Withdrawing..." : "Withdraw"}
                      </button>
                    )}
                  </div>
                </div>
                <div className="mt-4 space-y-2 md:pl-16">
                  <p className="text-sm text-on-surface-variant">
                    {copy.talent}
                    {nudge && (
                      <span className="text-white">
                        {" "}No update for {daysSince(lastMove)} days, so a polite follow-up is fair.
                      </span>
                    )}
                  </p>
                  {app.founder_note && (
                    <div className="border-l-[3px] border-sunshine pl-4">
                      <div className="mb-1 text-sm font-semibold text-white">
                        Message from {app.startup_name || "the startup"}
                        {app.founder_note_at ? `, ${waitingLabel(daysSince(app.founder_note_at))}` : ""}
                      </div>
                      <p className="text-sm text-white whitespace-pre-wrap">{app.founder_note}</p>
                    </div>
                  )}
                  {app.cover_letter && (
                    <p className="text-xs text-on-surface-variant line-clamp-2">Your note: &ldquo;{app.cover_letter}&rdquo;</p>
                  )}
                </div>

                {/* Application Timeline (final answers other than "accepted" end the track) */}
                {app.status !== "rejected" && app.status !== "withdrawn" && (
                <div className="mt-5 grid md:pl-16 grid-cols-2 sm:flex sm:items-center gap-2">
                  {["applied", "reviewing", "interview", "accepted"].map((step, i) => {
                    const stepOrder = ["applied", "reviewing", "interview", "accepted"];
                    const currentIdx = stepOrder.indexOf(app.status);
                    const isActive = i <= currentIdx;
                    return (
                      <div key={step} className="flex items-center gap-2 sm:flex-1 min-w-0">
                        <div className={`w-2.5 h-2.5 rounded-full shrink-0 ${isActive ? "bg-white" : "border border-white/40"}`} />
                        <span className={`text-xs truncate ${isActive ? "text-white" : "text-on-surface-variant"}`}>{STATUS_COPY[step as AppStatus].label}</span>
                        {i < 3 && <div className={`hidden sm:block flex-1 h-px ${isActive && i < currentIdx ? "bg-white" : "bg-white/20"}`} />}
                      </div>
                    );
                  })}
                </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="glass-panel p-12 rounded-2xl border border-white/10 text-center">
          <h3 className="text-lg font-bold text-white mb-2">No applications yet</h3>
          <p className="text-sm text-on-surface-variant mb-6">See open roles and apply to your first role.</p>
          <Link href="/jobs" className="px-6 py-2 bg-primary text-on-primary rounded-xl text-sm font-semibold hover:bg-primary/90 inline-block">
            See open roles
          </Link>
        </div>
      )}
    </div>
  );
}
