"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { profileService } from "@/lib/services/profile.service";
import { workflowService } from "@/lib/services/workflow.service";
import { opportunityService } from "@/lib/services/opportunity.service";
import { applicationService } from "@/lib/services/application.service";
import { Modal } from "@/components/shared/modal";
import { ProfileLink } from "@/components/shared/profile-link";
import { toast } from "@/components/shared/toast";
import { AiDraftButton } from "@/components/ai/ai-draft-button";

const APP_FILTERS: { id: string; label: string; statuses: string[] }[] = [
  { id: "active", label: "To review", statuses: ["applied", "reviewing", "interview"] },
  { id: "accepted", label: "Accepted", statuses: ["accepted"] },
  { id: "closed", label: "Declined / withdrawn", statuses: ["rejected", "withdrawn"] },
  { id: "all", label: "All", statuses: ["applied", "reviewing", "interview", "accepted", "rejected", "withdrawn"] },
];

const STATUS_STYLE: Record<string, string> = {
  applied: "bg-white/10 text-white",
  reviewing: "bg-blue-500/20 text-blue-300",
  interview: "bg-amber-500/20 text-amber-300",
  accepted: "bg-emerald-500/20 text-emerald-300",
  rejected: "bg-red-500/20 text-red-300",
  withdrawn: "bg-white/5 text-on-surface-variant",
};

export default function RecruitmentPage() {
  const [startup, setStartup] = useState<any>(null);
  const [opportunities, setOpportunities] = useState<any[]>([]);
  const [applications, setApplications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [commitment, setCommitment] = useState("full_time");
  const [location, setLocation] = useState("Remote");
  const [equityRange, setEquityRange] = useState("");
  const [skillsInput, setSkillsInput] = useState("");
  const [creating, setCreating] = useState(false);
  const [updatingAppId, setUpdatingAppId] = useState<string | null>(null);
  const [appFilter, setAppFilter] = useState<string>("active");

  const loadData = async () => {
    try {
      const { data: prof } = await profileService.getCurrentProfile();
      if (!prof) return;

      const { startup: myStartup, memberRole } = await workflowService.getWorkspaceContext(prof.id);
      if (!myStartup || (memberRole !== "owner" && memberRole !== "admin")) {
        setLoading(false);
        return;
      }

      setStartup(myStartup);
      const [oppsRes, appsRes] = await Promise.all([
        workflowService.listStartupRoles(myStartup.id),
        applicationService.getStartupApplications(myStartup.id, { pageSize: 100 }),
      ]);
      setOpportunities(oppsRes.data || []);
      setApplications(appsRes.data || []);
    } catch (e) {
      console.error(e);
      toast.error("Unable to load recruitment data.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreateRole = async () => {
    if (!startup || !title.trim() || creating) return;
    setCreating(true);
    try {
      const skills = skillsInput
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      const { error } = await opportunityService.createOpportunity({
        startup_id: startup.id,
        title: title.trim(),
        description: description.trim() || null,
        commitment: commitment as any,
        location: location.trim() || "Remote",
        experience_level: null,
        equity_range: equityRange.trim() || null,
        required_skills: skills,
        status: "open",
      });

      if (error) {
        toast.error("Failed to publish role. Please check inputs and try again.");
        return;
      }

      toast.success(`Published role "${title.trim()}".`);
      setShowCreate(false);
      setTitle("");
      setDescription("");
      setEquityRange("");
      setSkillsInput("");
      await loadData();
    } catch {
      toast.error("Unable to publish role right now.");
    } finally {
      setCreating(false);
    }
  };

  const handleRoleStatus = async (opp: any, status: "open" | "paused" | "closed") => {
    const { error } = await workflowService.setRoleStatus(opp.id, status);
    if (error) {
      toast.error("Could not update the role.");
      return;
    }
    toast.success(
      status === "open" ? `"${opp.title}" is open for applications.` : `"${opp.title}" is ${status}. It no longer accepts applications.`
    );
    setOpportunities((prev) => prev.map((o) => (o.id === opp.id ? { ...o, status } : o)));
  };

  const handleApplicationStatus = async (
    appId: string,
    status: "reviewing" | "interview" | "accepted" | "rejected"
  ) => {
    if (status === "accepted" && !confirm("Accept this applicant? They will join your team workspace.")) return;
    if (status === "rejected" && !confirm("Decline this applicant? They will be notified.")) return;
    if (updatingAppId) return;
    setUpdatingAppId(appId);
    try {
      const { error } = await applicationService.updateStatus(appId, status);
      if (error) {
        toast.error("Failed to update application status.");
        return;
      }
      toast.success(
        status === "accepted"
          ? "Applicant accepted and added to your team."
          : status === "rejected"
          ? "Applicant declined and notified."
          : `Application moved to ${status}. The applicant has been notified.`
      );
      await loadData();
    } catch {
      toast.error("Unable to update application status.");
    } finally {
      setUpdatingAppId(null);
    }
  };

  const visibleApplications = applications.filter((a) =>
    (APP_FILTERS.find((f) => f.id === appFilter) ?? APP_FILTERS[0]).statuses.includes(a.status)
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-8 h-8 border-2 border-white/20 border-t-white rounded-full animate-spin" />
      </div>
    );
  }

  if (!startup) {
    return (
      <div className="w-full max-w-[900px] mx-auto glass-panel p-8 sm:p-12 rounded-2xl border border-white/10 text-center">
        <h1 className="text-2xl font-bold text-white mb-2">Hiring</h1>
        <p className="text-sm text-on-surface-variant mb-6">
          Create your startup to post open roles and review applicants. Only a startup&apos;s owner and admins can manage hiring.
        </p>
        <Link
          href="/startup/create"
          className="px-6 py-2.5 bg-primary text-on-primary rounded-xl text-sm font-semibold hover:bg-primary/90 inline-block"
        >
          Launch Startup
        </Link>
      </div>
    );
  }

  return (
    <div className="w-full max-w-[1200px] mx-auto animate-in fade-in space-y-8 pb-12">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-on-surface">
            Hiring
          </h1>
          <p className="text-sm text-on-surface-variant mt-1">
            Manage open opportunities and incoming applications for {startup.name}.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate(true)}
          className="px-5 py-2.5 bg-primary text-on-primary rounded-xl font-semibold text-sm hover:bg-primary/90 transition-all flex items-center justify-center gap-2 shrink-0"
        >
          <span aria-hidden="true" className="material-symbols-outlined text-[18px]">
            add
          </span>
          Post Role
        </button>
      </header>

      {/* Open Roles */}
      <section className="space-y-4">
        <h2 className="text-lg font-bold text-white">
          Roles ({opportunities.filter((o) => o.status === "open").length} open)
        </h2>
        {opportunities.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {opportunities.map((opp: any) => (
              <div
                key={opp.id}
                className="glass-panel p-5 rounded-2xl border border-white/10 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <h3 className="text-base font-bold text-white">{opp.title}</h3>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase shrink-0 ${
                      opp.status === "open" ? "bg-emerald-500/20 text-emerald-400" : "bg-white/10 text-on-surface-variant"
                    }`}>
                      {opp.status}
                    </span>
                  </div>
                  <p className="text-xs text-on-surface-variant capitalize">
                    {opp.commitment?.replace("_", " ")} &bull; {opp.location}
                    {opp.equity_range ? ` • ${opp.equity_range} equity` : ""}
                    {` • ${applications.filter((a) => a.opportunity_id === opp.id).length} applicants`}
                  </p>
                  {opp.description && (
                    <p className="text-xs text-on-surface-variant mt-2 line-clamp-2">
                      {opp.description}
                    </p>
                  )}
                </div>
                <div className="flex items-center justify-between pt-3 border-t border-white/5 text-xs">
                  <Link
                    href={`/opportunities/${opp.id}`}
                    className="text-white hover:underline"
                  >
                    View listing &rarr;
                  </Link>
                  <div className="flex items-center gap-3">
                  {opp.status === "open" ? (
                    <button type="button" onClick={() => handleRoleStatus(opp, "closed")} className="text-on-surface-variant hover:text-white font-medium">
                      Close
                    </button>
                  ) : (
                    <button type="button" onClick={() => handleRoleStatus(opp, "open")} className="text-emerald-400 hover:text-emerald-300 font-medium">
                      Reopen
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={async () => {
                      if (!confirm(`Delete role "${opp.title}"? Its applications are deleted too. Close the role instead to keep them.`)) return;
                      const { error } = await opportunityService.deleteOpportunity(opp.id);
                      if (error) {
                        toast.error("Failed to delete role.");
                      } else {
                        toast.success(`Deleted role "${opp.title}".`);
                        setOpportunities((prev) => prev.filter((o) => o.id !== opp.id));
                      }
                    }}
                    className="text-red-400 hover:text-red-300 font-medium"
                  >
                    Delete
                  </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="glass-panel p-8 rounded-2xl border border-white/10 text-center">
            <p className="text-sm text-on-surface-variant">
              No roles posted yet. Click &ldquo;Post Role&rdquo; to recruit builders.
            </p>
          </div>
        )}
      </section>

      {/* Applications */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-white">
            Applications ({applications.length})
          </h2>
          <div className="flex gap-2 flex-wrap" role="group" aria-label="Filter applications">
            {APP_FILTERS.map((f) => {
              const n = applications.filter((a) => f.statuses.includes(a.status)).length;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setAppFilter(f.id)}
                  aria-pressed={appFilter === f.id}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                    appFilter === f.id
                      ? "bg-primary text-on-primary border-primary"
                      : "bg-surface-container-high border-white/10 text-on-surface-variant hover:border-white/20"
                  }`}
                >
                  {f.label} ({n})
                </button>
              );
            })}
          </div>
        </div>
        {visibleApplications.length > 0 ? (
          <div className="space-y-3">
            {visibleApplications.map((app: any) => {
              const applicant = app.applicant || {};
              const busy = updatingAppId === app.id;
              const open = app.status === "applied" || app.status === "reviewing" || app.status === "interview";
              return (
              <div
                key={app.id}
                className="glass-panel p-5 rounded-2xl border border-white/10 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <ProfileLink
                      profileId={app.applicant_id}
                      role="talent"
                      className="text-sm font-bold text-white hover:underline"
                    >
                      {applicant.name || "Applicant"}
                    </ProfileLink>
                    <span className={`text-[10px] uppercase px-2 py-0.5 rounded font-bold ${STATUS_STYLE[app.status] || "bg-white/10 text-white"}`}>
                      {app.status}
                    </span>
                  </div>
                  {applicant.headline && (
                    <p className="text-xs text-on-surface-variant">{applicant.headline}</p>
                  )}
                  <p className="text-xs text-on-surface-variant">
                    Applied for {app.opportunity?.title || "a role"} &bull;{" "}
                    {new Date(app.applied_at).toLocaleDateString()}
                  </p>
                  {Array.isArray(applicant.skills) && applicant.skills.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-2">
                      {applicant.skills.slice(0, 6).map((sk: string) => (
                        <span key={sk} className="px-2 py-0.5 rounded bg-white/5 border border-white/5 text-[10px] text-on-surface-variant">{sk}</span>
                      ))}
                    </div>
                  )}
                  {app.cover_letter && (
                    <p className="text-xs text-on-surface-variant mt-2 whitespace-pre-wrap">
                      &ldquo;{app.cover_letter}&rdquo;
                    </p>
                  )}
                  {app.resume_url && (
                    <a href={app.resume_url} target="_blank" rel="noopener noreferrer" className="text-xs text-primary hover:underline mt-2 inline-block">
                      View resume
                    </a>
                  )}
                </div>

                <div className="flex flex-wrap gap-2 shrink-0">
                  <Link
                    href={`/messages?to=${app.applicant_id}`}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-white/5 border border-white/10 text-white hover:bg-white/10"
                  >
                    Message
                  </Link>
                  {app.status === "applied" && (
                    <button type="button" disabled={busy} onClick={() => handleApplicationStatus(app.id, "reviewing")}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-500/15 text-blue-300 hover:bg-blue-500/25 disabled:opacity-50">
                      Start review
                    </button>
                  )}
                  {(app.status === "applied" || app.status === "reviewing") && (
                    <button type="button" disabled={busy} onClick={() => handleApplicationStatus(app.id, "interview")}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-500/15 text-amber-300 hover:bg-amber-500/25 disabled:opacity-50">
                      Interview
                    </button>
                  )}
                  {open && (
                    <>
                      <button type="button" disabled={busy} onClick={() => handleApplicationStatus(app.id, "accepted")}
                        className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25 disabled:opacity-50">
                        Accept
                      </button>
                      <button type="button" disabled={busy} onClick={() => handleApplicationStatus(app.id, "rejected")}
                        className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-red-500/15 text-red-300 hover:bg-red-500/25 disabled:opacity-50">
                        Decline
                      </button>
                    </>
                  )}
                </div>
              </div>
              );
            })}
          </div>
        ) : (
          <div className="glass-panel p-8 rounded-2xl border border-white/10 text-center">
            <p className="text-sm text-on-surface-variant">
              {applications.length === 0 ? "No applications received yet." : "No applications in this view."}
            </p>
          </div>
        )}
      </section>

      <Modal open={showCreate} onClose={() => setShowCreate(false)} title="Post Open Role" size="lg">
        <div className="space-y-4">
          <div className="space-y-2">
            <label className="text-sm text-on-surface-variant font-medium">Role Title *</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Founding Full-Stack Engineer"
              className="w-full bg-surface-container-high border border-white/10 rounded-xl p-3 text-sm text-white focus:border-white/40 focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-sm text-on-surface-variant font-medium">Commitment</label>
              <select
                value={commitment}
                onChange={(e) => setCommitment(e.target.value)}
                className="w-full bg-surface-container-high border border-white/10 rounded-xl p-3 text-sm text-white focus:border-white/40 focus:outline-none"
              >
                <option value="full_time">Full Time</option>
                <option value="part_time">Part Time</option>
                <option value="contract">Contract</option>
                <option value="internship">Internship</option>
                <option value="equity_only">Equity Only</option>
              </select>
            </div>
            <div className="space-y-2">
              <label className="text-sm text-on-surface-variant font-medium">Location</label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Remote"
                className="w-full bg-surface-container-high border border-white/10 rounded-xl p-3 text-sm text-white focus:border-white/40 focus:outline-none"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-sm text-on-surface-variant font-medium">Equity Range (Optional)</label>
              <input
                type="text"
                value={equityRange}
                onChange={(e) => setEquityRange(e.target.value)}
                placeholder="e.g. 0.5% - 1.5%"
                className="w-full bg-surface-container-high border border-white/10 rounded-xl p-3 text-sm text-white focus:border-white/40 focus:outline-none"
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm text-on-surface-variant font-medium">Required Skills (comma-separated)</label>
              <input
                type="text"
                value={skillsInput}
                onChange={(e) => setSkillsInput(e.target.value)}
                placeholder="TypeScript, Next.js, PostgreSQL"
                className="w-full bg-surface-container-high border border-white/10 rounded-xl p-3 text-sm text-white focus:border-white/40 focus:outline-none"
              />
            </div>
          </div>
          <div className="space-y-2">
            <label className="text-sm text-on-surface-variant font-medium">Description</label>
            <AiDraftButton
              label="Write with AI"
              useLabel="Use as description"
              missingHint="Add a role title first."
              getRequest={() =>
                title.trim().length >= 2
                  ? { task: "job_description", title, skills: skillsInput, commitment, location, equity: equityRange, notes: description }
                  : null
              }
              onUse={setDescription}
            />
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe key responsibilities and what the builder will own..."
              className="w-full bg-surface-container-high border border-white/10 rounded-xl p-3 text-sm text-white focus:border-white/40 focus:outline-none min-h-[110px] resize-none"
            />
          </div>
          <div className="flex justify-end gap-3 pt-4 border-t border-white/5">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="px-4 py-2 text-sm text-on-surface-variant hover:text-white"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleCreateRole}
              disabled={!title.trim() || creating}
              className="px-6 py-2 bg-primary text-on-primary rounded-xl text-sm font-semibold hover:bg-primary/90 disabled:opacity-50"
            >
              {creating ? "Publishing..." : "Publish Role"}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
