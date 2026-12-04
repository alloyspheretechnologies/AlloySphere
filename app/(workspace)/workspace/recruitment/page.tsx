"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { profileService } from "@/lib/services/profile.service";
import { startupService } from "@/lib/services/startup.service";
import { opportunityService } from "@/lib/services/opportunity.service";
import { applicationService } from "@/lib/services/application.service";
import { Modal } from "@/components/shared/modal";
import { ProfileLink } from "@/components/shared/profile-link";
import { toast } from "@/components/shared/toast";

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

  const loadData = async () => {
    try {
      const { data: prof } = await profileService.getCurrentProfile();
      if (!prof) return;

      const { data: myStartups } = await startupService.getMyStartups(prof.id);
      const myStartup = myStartups?.[0];
      if (!myStartup) {
        setLoading(false);
        return;
      }

      setStartup(myStartup);
      const [oppsRes, appsRes] = await Promise.all([
        opportunityService.listOpportunities({ startupId: myStartup.id, pageSize: 50 }),
        applicationService.getStartupApplications(myStartup.id, { pageSize: 50 }),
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

  const handleApplicationStatus = async (
    appId: string,
    status: "reviewing" | "interview" | "accepted" | "rejected"
  ) => {
    if (updatingAppId) return;
    setUpdatingAppId(appId);
    try {
      const { error } = await applicationService.updateStatus(appId, status);
      if (error) {
        toast.error("Failed to update application status.");
        return;
      }
      toast.success(`Application marked as ${status}.`);
      await loadData();
    } catch {
      toast.error("Unable to update application status.");
    } finally {
      setUpdatingAppId(null);
    }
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
      <div className="w-full max-w-[900px] mx-auto glass-panel p-8 sm:p-12 rounded-2xl border border-white/10 text-center">
        <h1 className="text-2xl font-bold text-white mb-2">Recruitment</h1>
        <p className="text-sm text-on-surface-variant mb-6">
          Create or join a startup to post open roles and review applicants.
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
            Recruitment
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
          Open Roles ({opportunities.length})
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
                    <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 text-[10px] font-bold uppercase shrink-0">
                      {opp.status}
                    </span>
                  </div>
                  <p className="text-xs text-on-surface-variant capitalize">
                    {opp.commitment?.replace("_", " ")} &bull; {opp.location}
                    {opp.equity_range ? ` • ${opp.equity_range} equity` : ""}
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
                    View Public Listing &rarr;
                  </Link>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!confirm(`Delete role "${opp.title}"?`)) return;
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
            ))}
          </div>
        ) : (
          <div className="glass-panel p-8 rounded-2xl border border-white/10 text-center">
            <p className="text-sm text-on-surface-variant">
              No open roles posted yet. Click &ldquo;Post Role&rdquo; to recruit builders.
            </p>
          </div>
        )}
      </section>

      {/* Applications */}
      <section className="space-y-4">
        <h2 className="text-lg font-bold text-white">
          Incoming Applications ({applications.length})
        </h2>
        {applications.length > 0 ? (
          <div className="space-y-3">
            {applications.map((app: any) => (
              <div
                key={app.id}
                className="glass-panel p-5 rounded-2xl border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <ProfileLink
                      profileId={app.applicant_id}
                      role="talent"
                      className="text-sm font-bold text-white hover:underline"
                    >
                      {app.applicant_name || "Applicant"}
                    </ProfileLink>
                    <span className="text-[10px] uppercase px-2 py-0.5 rounded bg-white/10 text-white font-bold">
                      {app.status}
                    </span>
                  </div>
                  <p className="text-xs text-on-surface-variant">
                    Applied for {app.opportunity_title || "Role"} &bull;{" "}
                    {new Date(app.applied_at || app.created_at).toLocaleDateString()}
                  </p>
                  {app.cover_letter && (
                    <p className="text-xs text-on-surface-variant mt-2 line-clamp-2">
                      &ldquo;{app.cover_letter}&rdquo;
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={updatingAppId === app.id}
                    onClick={() => handleApplicationStatus(app.id, "interview")}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-500/15 text-amber-300 hover:bg-amber-500/25 disabled:opacity-50"
                  >
                    Interview
                  </button>
                  <button
                    type="button"
                    disabled={updatingAppId === app.id}
                    onClick={() => handleApplicationStatus(app.id, "accepted")}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25 disabled:opacity-50"
                  >
                    Accept
                  </button>
                  <button
                    type="button"
                    disabled={updatingAppId === app.id}
                    onClick={() => handleApplicationStatus(app.id, "rejected")}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-red-500/15 text-red-300 hover:bg-red-500/25 disabled:opacity-50"
                  >
                    Decline
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="glass-panel p-8 rounded-2xl border border-white/10 text-center">
            <p className="text-sm text-on-surface-variant">
              No applications received yet.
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
