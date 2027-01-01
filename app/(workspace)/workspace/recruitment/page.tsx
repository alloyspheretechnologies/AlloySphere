"use client";

import { Icon } from "@/components/ui/icon";
import { AppHeader } from "@/components/layout/app-header";
import { useEffect, useState } from "react";
import { ResumeButton } from "@/components/profile/resume";
import Link from "next/link";
import { profileService } from "@/lib/services/profile.service";
import { workflowService } from "@/lib/services/workflow.service";
import { opportunityService } from "@/lib/services/opportunity.service";
import { applicationService } from "@/lib/services/application.service";
import { Modal } from "@/components/shared/modal";
import { ProfileLink } from "@/components/shared/profile-link";
import { toast } from "@/components/shared/toast";
import { useLiveRefresh } from "@/hooks/use-live-refresh";
import { deleteRoleQuestion, validateRoleTitle, validateRoleDescription, tidyRoleTitle, parsePayRange } from "@/lib/talent/role-validation";
import { compensationSummary } from "@/lib/talent/compensation";
import { ShareButtons } from "@/components/share/share-buttons";
import { absoluteUrl } from "@/lib/share";
import { refreshPublicPage } from "@/lib/startup/public-update";
import { STATUS_COPY, daysSince, needsNudge, waitingLabel, type AppStatus } from "@/lib/talent/application-status";

type ReviewStatus = "reviewing" | "interview" | "accepted" | "rejected";

// Starting points for the note to the applicant. Founders can edit or clear them.
const NOTE_TEMPLATES: Record<ReviewStatus, string> = {
  reviewing: "",
  interview: "Thanks for applying! We'd like to set up a short call. What times work for you this week?",
  accepted: "Welcome aboard! I'll message you about next steps and your first week.",
  rejected:
    "Thank you for applying and for your time. We've decided to go with another candidate for this role. We'd be glad to see you apply again as we grow.",
};

const ACTION_COPY: Record<ReviewStatus, { title: string; confirm: string; help: string }> = {
  reviewing: { title: "Start review", confirm: "Start review", help: "The applicant sees that you're reviewing their application." },
  interview: { title: "Invite to interview", confirm: "Invite to interview", help: "The applicant is told you want to talk. Add how and when to reach you." },
  accepted: { title: "Accept applicant", confirm: "Accept and add to team", help: "They join your team workspace straight away." },
  rejected: {
    title: "Decline applicant",
    confirm: "Decline and send",
    help: "A kind, short reason helps a candidate more than silence. Your note goes with the notification.",
  },
};

const APP_FILTERS: { id: string; label: string; statuses: string[] }[] = [
  { id: "active", label: "To review", statuses: ["applied", "reviewing", "interview"] },
  { id: "accepted", label: "Accepted", statuses: ["accepted"] },
  { id: "closed", label: "Declined / withdrawn", statuses: ["rejected", "withdrawn"] },
  { id: "all", label: "All", statuses: ["applied", "reviewing", "interview", "accepted", "rejected", "withdrawn"] },
];

const STATUS_STYLE: Record<string, string> = {
  applied: "bg-white/10 text-white",
  reviewing: "bg-white/15 text-white",
  interview: "bg-sunshine text-graphite",
  accepted: "bg-graphite text-cloud",
  rejected: "bg-red-500/20 text-red-300",
  withdrawn: "bg-white/5 text-on-surface-variant",
};

export default function RecruitmentPage() {
  const [startup, setStartup] = useState<any>(null);
  const [opportunities, setOpportunities] = useState<any[]>([]);
  const [applications, setApplications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [showCreate, setShowCreate] = useState(false);
  /** The role being changed, or null when posting a new one. */
  const [editing, setEditing] = useState<any>(null);
  const [experience, setExperience] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [descriptionTouched, setDescriptionTouched] = useState(false);
  const [commitment, setCommitment] = useState("part_time");
  const [location, setLocation] = useState("Remote");
  const [equityRange, setEquityRange] = useState("");
  const [payMin, setPayMin] = useState("");
  const [payMax, setPayMax] = useState("");
  const [payPeriod, setPayPeriod] = useState<"month" | "year">("year");
  const [payUnpaid, setPayUnpaid] = useState(false);
  const [titleTouched, setTitleTouched] = useState(false);
  const [pendingAction, setPendingAction] = useState<{ app: any; status: ReviewStatus } | null>(null);
  const [actionNote, setActionNote] = useState("");
  const [skillsInput, setSkillsInput] = useState("");
  const [creating, setCreating] = useState(false);
  /** The role just published, to share. */
  const [published, setPublished] = useState<{ id: string; title: string; commitment: string | null } | null>(null);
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
      if (oppsRes.error || appsRes.error) throw oppsRes.error ?? appsRes.error;
      setOpportunities(oppsRes.data);
      setApplications(appsRes.data);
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
  useLiveRefresh(loadData);

  // The home page links straight to an empty role form.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).has("new")) setShowCreate(true);
  }, []);

  const titleCheck = validateRoleTitle(title);
  const descriptionCheck = validateRoleDescription(description);
  const payCheck = parsePayRange({ min: payMin, max: payMax });
  const hasPay = payCheck.ok && (payCheck.min !== null || payCheck.max !== null);

  const resetForm = () => {
    setEditing(null);
    setTitle("");
    setTitleTouched(false);
    setCommitment("part_time");
    setLocation("Remote");
    setExperience("");
    setPayMin("");
    setPayMax("");
    setPayPeriod("year");
    setPayUnpaid(false);
    setDescription("");
    setDescriptionTouched(false);
    setEquityRange("");
    setSkillsInput("");
  };

  const openEdit = (opp: any) => {
    setEditing(opp);
    setTitle(opp.title ?? "");
    setTitleTouched(true);
    setCommitment(opp.commitment ?? "part_time");
    setLocation(opp.location ?? "");
    setExperience(opp.experience_level ?? "");
    setPayMin(opp.salary_min != null ? String(opp.salary_min) : "");
    setPayMax(opp.salary_max != null ? String(opp.salary_max) : "");
    setPayPeriod(opp.salary_period === "month" ? "month" : "year");
    setPayUnpaid(!!opp.pay_unpaid);
    setDescription(opp.description ?? "");
    // Say straight away when an older role still needs a description.
    setDescriptionTouched(true);
    setEquityRange(opp.equity_range ?? "");
    setSkillsInput((opp.required_skills ?? []).join(", "));
    setShowCreate(true);
  };

  // A half-written new role is kept when the form closes; changes to a posted one are not.
  const closeForm = () => {
    setShowCreate(false);
    if (editing) resetForm();
  };

  const handleSaveRole = async () => {
    setTitleTouched(true);
    if (!startup || creating) return;
    if (!titleCheck.ok) {
      toast.error(titleCheck.error || "Check the role title.");
      return;
    }
    if (!descriptionCheck.ok) {
      setDescriptionTouched(true);
      toast.error(descriptionCheck.error || "Describe the role.");
      document.getElementById("role-description")?.focus();
      return;
    }
    if (!payCheck.ok) {
      toast.error(payCheck.error || "Check the pay range.");
      return;
    }
    if (!hasPay && !payUnpaid && commitment !== "equity_only") {
      toast.error("Add a pay range, or tick \"This role is unpaid\". Candidates skip roles that hide pay.");
      return;
    }
    setCreating(true);
    try {
      const cleanTitle = tidyRoleTitle(title);
      const skills = skillsInput
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      const fields = {
        title: cleanTitle,
        description: description.trim(),
        commitment: commitment as any,
        location: location.trim() || "Remote",
        experience_level: experience.trim() || null,
        equity_range: equityRange.trim() || null,
        required_skills: skills,
      };

      if (editing) {
        const { error: saveError } = await opportunityService.updateOpportunity(editing.id, {
          ...fields,
          salary_min: payCheck.min,
          salary_max: payCheck.max,
          salary_currency: hasPay ? editing.salary_currency ?? "INR" : null,
          salary_period: hasPay ? payPeriod : null,
          pay_unpaid: !hasPay && payUnpaid,
        });
        if (saveError) {
          toast.error("Could not save your changes. Please try again.");
          return;
        }
        await refreshPublicPage(startup.slug);
        toast.success(`Saved "${cleanTitle}".`);
        setShowCreate(false);
        resetForm();
        await loadData();
        return;
      }

      const { data: created, error } = await opportunityService.createOpportunity({
        ...fields,
        startup_id: startup.id,
        status: "open",
        // Pay keys are only sent when filled, so roles still post on a
        // database that hasn't run migration 00041 yet.
        ...(payCheck.min !== null || payCheck.max !== null
          ? { salary_min: payCheck.min, salary_max: payCheck.max, salary_currency: "INR", salary_period: payPeriod }
          : {}),
        ...(!hasPay && payUnpaid ? { pay_unpaid: true } : {}),
      });

      if (error) {
        toast.error("Failed to publish role. Please check inputs and try again.");
        return;
      }

      await refreshPublicPage(startup.slug);
      if (created && startup.visibility === "public" && startup.status === "active") setPublished(created);
      else toast.success(`Published role "${cleanTitle}".`);
      setShowCreate(false);
      resetForm();
      await loadData();
    } catch {
      toast.error(editing ? "Unable to save the role right now." : "Unable to publish role right now.");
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
    void refreshPublicPage(startup.slug);
  };

  const openAction = (app: any, status: ReviewStatus) => {
    if (status === "reviewing") {
      // Nothing to explain yet: move it straight away.
      void handleApplicationStatus(app.id, status);
      return;
    }
    setPendingAction({ app, status });
    setActionNote(NOTE_TEMPLATES[status]);
  };

  const handleApplicationStatus = async (appId: string, status: ReviewStatus, note?: string) => {
    if (updatingAppId) return;
    setUpdatingAppId(appId);
    try {
      const { error, noteDropped } = await applicationService.updateStatus(appId, status, note);
      if (error) {
        toast.error("Failed to update application status.");
        return;
      }
      toast.success(
        status === "accepted"
          ? "Applicant accepted and added to your team."
          : status === "rejected"
          ? "Applicant declined and notified."
          : `Moved to ${STATUS_COPY[status].label.toLowerCase()}. The applicant has been notified.`
      );
      if (noteDropped) toast.info("Your note wasn't saved yet. Send it in Messages instead.");
      setPendingAction(null);
      await loadData();
    } catch {
      toast.error("Unable to update application status.");
    } finally {
      setUpdatingAppId(null);
    }
  };

  const waitingTooLong = applications.filter((a) => needsNudge(a)).length;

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
          Launch startup
        </Link>
      </div>
    );
  }

  return (
    <div className="w-full animate-in fade-in space-y-8 pb-12">
      <AppHeader title="Hiring" lead={`Post roles and review applicants for ${startup.name}.`} art="work" className="">
        <button
          type="button"
          onClick={() => setShowCreate(true)}
          className="px-5 py-2.5 bg-primary text-on-primary rounded-xl font-semibold text-sm hover:bg-primary/90 transition-all flex items-center justify-center gap-2 shrink-0"
        >
          <Icon name="add" className="text-[18px]" />
          Post a role
        </button>
      </AppHeader>

      {waitingTooLong > 0 && (
        <div className="glass-panel p-4 rounded-xl border border-primary/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-sm text-on-surface-variant">
            <span className="text-white font-semibold">
              {waitingTooLong} {waitingTooLong === 1 ? "applicant has" : "applicants have"} waited more than a week for a reply.
            </span>{" "}
            A quick yes, no or &ldquo;still reviewing&rdquo; keeps good candidates interested.
          </p>
          <button
            type="button"
            onClick={() => setAppFilter("active")}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-primary text-on-primary hover:bg-primary/90 shrink-0"
          >
            Review now
          </button>
        </div>
      )}

      {/* Open Roles */}
      <section className="space-y-4">
        <h2 className="border-b-2 border-white pb-3 text-xl font-bold text-white !mb-0">
          Roles ({opportunities.filter((o) => o.status === "open").length} open)
        </h2>
        {opportunities.length > 0 ? (
          <div className="!mt-0">
            {opportunities.map((opp: any) => (
              <div
                key={opp.id}
                className="flex flex-col justify-between gap-3 border-b border-white/15 py-5 md:flex-row md:items-center md:gap-8"
              >
                <div>
                  <div className="flex items-center gap-3 mb-1">
                    <h3 className="text-[17px] font-semibold text-white">{opp.title}</h3>
                    {opp.status !== "open" && (
                      <span className="shrink-0 rounded bg-white/10 px-2 py-0.5 text-xs font-semibold text-on-surface-variant first-letter:uppercase">
                        {opp.status}
                      </span>
                    )}
                  </div>
                  <p className="text-[15px] text-on-surface-variant first-letter:uppercase">
                    {opp.commitment?.replace("_", " ")}, {opp.location}
                    {`, ${compensationSummary(opp).label}`}
                    {((n) => `, ${n || "no"} ${n === 1 ? "applicant" : "applicants"}`)(applications.filter((a) => a.opportunity_id === opp.id).length)}
                  </p>
                  {opp.description && (
                    <p className="text-[15px] text-on-surface-variant mt-1 line-clamp-2 max-w-[44rem]">
                      {opp.description}
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-5 text-[15px]">
                  <Link
                    href={`/opportunities/${opp.id}`}
                    className="inline-flex min-h-10 items-center text-white hover:underline"
                  >
                    View listing
                  </Link>
                  <div className="flex items-center gap-5">
                  <button type="button" onClick={() => openEdit(opp)} aria-label={`Edit ${opp.title}`} className="font-medium text-white hover:underline">
                    Edit
                  </button>
                  {opp.status === "open" ? (
                    <button type="button" onClick={() => handleRoleStatus(opp, "closed")} className="text-on-surface-variant hover:text-white font-medium">
                      Close
                    </button>
                  ) : (
                    <button type="button" onClick={() => handleRoleStatus(opp, "open")} className="font-semibold text-white underline underline-offset-4 font-medium">
                      Reopen
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={async () => {
                      if (!confirm(deleteRoleQuestion(opp.title))) return;
                      const { error } = await opportunityService.deleteOpportunity(opp.id);
                      if (error) {
                        toast.error("Failed to delete role.");
                      } else {
                        toast.success(`Deleted role "${opp.title}".`);
                        void refreshPublicPage(startup.slug);
                        setOpportunities((prev) => prev.filter((o) => o.id !== opp.id));
                        setApplications((prev) => prev.filter((a) => a.opportunity_id !== opp.id));
                      }
                    }}
                    aria-label={`Delete ${opp.title}`}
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
              No roles posted yet. Post one and talent with matching skills will see it.
            </p>
          </div>
        )}
      </section>

      {/* Applications */}
      <section>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b-2 border-white pb-3">
          <h2 className="text-xl font-bold text-white">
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
                      ? "bg-graphite text-cloud border-graphite"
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
          <div>
            {visibleApplications.map((app: any) => {
              const applicant = app.applicant || {};
              const busy = updatingAppId === app.id;
              const open = app.status === "applied" || app.status === "reviewing" || app.status === "interview";
              return (
              <div
                key={app.id}
                className="flex flex-col justify-between gap-4 border-b border-white/15 py-5 lg:flex-row lg:items-center lg:gap-8"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mb-0.5">
                    <ProfileLink
                      profileId={app.applicant_id}
                      role="talent"
                      className="text-[17px] font-semibold text-white hover:underline"
                    >
                      {applicant.name || "Applicant"}
                    </ProfileLink>
                    <span className={`text-xs px-2 py-0.5 rounded font-semibold ${STATUS_STYLE[app.status] || "bg-white/10 text-white"}`}>
                      {STATUS_COPY[app.status as AppStatus]?.label || app.status}
                    </span>
                    {(app.metadata?.source === "autopilot" || app.metadata?.source === "ai_draft") && (
                      <span
                        className="text-xs px-2 py-0.5 rounded font-semibold bg-white/10 text-on-surface-variant"
                        title={app.metadata.source === "autopilot" ? "Sent by the applicant's auto-apply rules" : "Written with AI and approved by the applicant"}
                      >
                        {app.metadata.source === "autopilot" ? "Auto-applied" : "AI-assisted"}
                        {typeof app.metadata.match_score === "number" ? `, ${app.metadata.match_score}% match` : ""}
                      </span>
                    )}
                    {needsNudge(app) && (
                      <span className="text-xs px-2 py-0.5 rounded font-semibold bg-sunshine text-graphite">
                        Waiting {daysSince(app.reviewed_at || app.applied_at)} days
                      </span>
                    )}
                  </div>
                  {applicant.headline && (
                    <p className="max-w-[44rem] text-[15px] text-on-surface-variant">{applicant.headline}</p>
                  )}
                  <p className="max-w-[44rem] text-[15px] text-on-surface-variant">
                    Applied for {app.opportunity?.title || "a role"}, {waitingLabel(daysSince(app.applied_at))}
                  </p>
                  {Array.isArray(applicant.skills) && applicant.skills.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-2">
                      {applicant.skills.slice(0, 6).map((sk: string) => (
                        <span key={sk} className="px-2 py-0.5 rounded bg-white/5 border border-white/5 text-xs text-on-surface-variant">{sk}</span>
                      ))}
                    </div>
                  )}
                  {app.cover_letter && (
                    <p className="max-w-[44rem] text-[15px] text-on-surface-variant mt-2 whitespace-pre-wrap">
                      &ldquo;{app.cover_letter}&rdquo;
                    </p>
                  )}
                  {app.founder_note && (
                    <p className="max-w-[44rem] text-[15px] text-on-surface-variant mt-2">
                      <span className="text-primary font-semibold">Your note:</span> {app.founder_note}
                    </p>
                  )}
                  {applicant.resume_url && (
                    <ResumeButton path={applicant.resume_url} className="mt-2 inline-flex min-h-10 items-center text-[15px] font-semibold text-white underline underline-offset-4">
                      View resume
                    </ResumeButton>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Link
                    href={`/messages?to=${app.applicant_id}`}
                    className="inline-flex min-h-10 items-center px-3.5 rounded-lg text-sm font-semibold border border-white/25 text-white hover:border-white"
                  >
                    Message
                  </Link>
                  {app.status === "applied" && (
                    <button type="button" disabled={busy} onClick={() => openAction(app, "reviewing")}
                      className="min-h-10 px-3.5 rounded-lg text-sm font-semibold border border-white/25 text-white hover:border-white disabled:opacity-50">
                      Start review
                    </button>
                  )}
                  {(app.status === "applied" || app.status === "reviewing") && (
                    <button type="button" disabled={busy} onClick={() => openAction(app, "interview")}
                      className="min-h-10 px-3.5 rounded-lg text-sm font-semibold border border-white/25 text-white hover:border-white disabled:opacity-50">
                      Interview
                    </button>
                  )}
                  {open && (
                    <>
                      <button type="button" disabled={busy} onClick={() => openAction(app, "accepted")}
                        className="min-h-10 px-3.5 rounded-lg text-sm font-semibold bg-primary text-on-primary disabled:opacity-50">
                        Accept
                      </button>
                      <button type="button" disabled={busy} onClick={() => openAction(app, "rejected")}
                        className="min-h-10 px-2 text-sm font-semibold text-red-400 hover:underline disabled:opacity-50">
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
          <div className="py-5">
            <p className="text-sm text-on-surface-variant">
              {applications.length === 0 ? "No applications received yet." : "No applications in this view."}
            </p>
          </div>
        )}
      </section>

      <Modal open={showCreate} onClose={closeForm} title={editing ? "Edit role" : "Post a role"} size="lg">
        <div className="space-y-4">
          <div className="space-y-2">
            <label className="text-sm text-on-surface-variant font-medium">Role title *</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onBlur={() => setTitleTouched(true)}
              placeholder="e.g. Backend Developer"
              maxLength={100}
              aria-invalid={titleTouched && !titleCheck.ok}
              aria-describedby="role-title-help"
              className={`w-full bg-surface-container-high border rounded-xl p-3 text-sm text-white focus:outline-none ${
                titleTouched && !titleCheck.ok ? "border-red-400/60" : "border-white/10 focus:border-white/40"
              }`}
            />
            <p id="role-title-help" className={`text-xs ${titleTouched && !titleCheck.ok ? "text-red-300" : "text-on-surface-variant"}`}>
              {titleTouched && !titleCheck.ok
                ? titleCheck.error
                : titleCheck.ok && tidyRoleTitle(title) !== title.trim()
                ? `We'll post it as "${tidyRoleTitle(title)}".`
                : "Talent search by title, so use the name of the job, like \"Backend Engineer\"."}
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-sm text-on-surface-variant font-medium">Commitment</label>
              <select
                value={commitment}
                onChange={(e) => setCommitment(e.target.value)}
                className="w-full bg-surface-container-high border border-white/10 rounded-xl p-3 text-sm text-white focus:border-white/40 focus:outline-none"
              >
                <option value="full_time">Full time</option>
                <option value="part_time">Part time</option>
                <option value="contract">Contract</option>
                <option value="internship">Internship</option>
                <option value="equity_only">Equity only</option>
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
          <fieldset className="space-y-2">
            <legend className="text-sm text-on-surface-variant font-medium">Pay in ₹ (or mark it unpaid below)</legend>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                inputMode="decimal"
                value={payMin}
                onChange={(e) => setPayMin(e.target.value)}
                aria-label="Minimum pay"
                placeholder="Min, e.g. 6L or 20k"
                className="w-full bg-surface-container-high border border-white/10 rounded-xl p-3 text-sm text-white focus:border-white/40 focus:outline-none"
              />
              <input
                type="text"
                inputMode="decimal"
                value={payMax}
                onChange={(e) => setPayMax(e.target.value)}
                aria-label="Maximum pay"
                placeholder="Max, e.g. 10L or 30k"
                className="w-full bg-surface-container-high border border-white/10 rounded-xl p-3 text-sm text-white focus:border-white/40 focus:outline-none"
              />
              <select
                value={payPeriod}
                onChange={(e) => setPayPeriod(e.target.value as "month" | "year")}
                aria-label="Pay period"
                className="w-full bg-surface-container-high border border-white/10 rounded-xl p-3 text-sm text-white focus:border-white/40 focus:outline-none"
              >
                <option value="year">per year</option>
                <option value="month">per month (stipend)</option>
              </select>
            </div>
            <p className={`text-xs ${payCheck.ok ? "text-on-surface-variant" : "text-red-300"}`}>
              {!payCheck.ok
                ? payCheck.error
                : payCheck.min !== null || payCheck.max !== null
                ? `Shows as: ${compensationSummary({ salary_min: payCheck.min, salary_max: payCheck.max, salary_period: payPeriod }).pay}`
                : commitment === "equity_only"
                ? "Equity-only roles can leave pay blank. Add the equity range below."
                : "Roles that show pay get more serious applicants."}
            </p>
            {commitment !== "equity_only" && (
              <label className="flex items-center gap-2 text-xs text-on-surface-variant">
                <input
                  type="checkbox"
                  checked={payUnpaid}
                  disabled={hasPay}
                  onChange={(e) => setPayUnpaid(e.target.checked)}
                />
                This role is unpaid (shown to candidates as &quot;Unpaid&quot;)
              </label>
            )}
          </fieldset>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-sm text-on-surface-variant font-medium">Equity range (optional)</label>
              <input
                type="text"
                value={equityRange}
                onChange={(e) => setEquityRange(e.target.value)}
                placeholder="e.g. 0.5% - 1.5%"
                className="w-full bg-surface-container-high border border-white/10 rounded-xl p-3 text-sm text-white focus:border-white/40 focus:outline-none"
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm text-on-surface-variant font-medium">Skills needed, separated by commas</label>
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
            <label htmlFor="role-experience" className="text-sm text-on-surface-variant font-medium">Experience (optional)</label>
            <input
              id="role-experience"
              type="text"
              value={experience}
              onChange={(e) => setExperience(e.target.value)}
              maxLength={60}
              placeholder="e.g. Students welcome, or 1 to 2 years"
              className="w-full bg-surface-container-high border border-white/10 rounded-xl p-3 text-sm text-white focus:border-white/40 focus:outline-none"
            />
          </div>
          <div className="space-y-2">
            <label htmlFor="role-description" className="text-sm text-on-surface-variant font-medium">Description</label>
            <textarea
              id="role-description"
              onBlur={() => setDescriptionTouched(!!description)}
              aria-invalid={descriptionTouched && !descriptionCheck.ok}
              aria-describedby="role-description-help"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe key responsibilities and what the builder will own..."
              className="w-full bg-surface-container-high border border-white/10 rounded-xl p-3 text-sm text-white focus:border-white/40 focus:outline-none min-h-[110px] resize-none"
            />
            <p id="role-description-help" className={`text-xs ${descriptionTouched && !descriptionCheck.ok ? "text-red-400" : "text-on-surface-variant"}`}>
              {descriptionTouched && !descriptionCheck.ok ? descriptionCheck.error : "Needed. Say what they will work on and what they should know."}
            </p>
          </div>
          <div className="flex justify-end gap-3 pt-4 border-t border-white/5">
            <button
              type="button"
              onClick={closeForm}
              className="px-4 py-2 text-sm text-on-surface-variant hover:text-white"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSaveRole}
              disabled={!titleCheck.ok || !payCheck.ok || creating}
              className="px-6 py-2 bg-primary text-on-primary rounded-xl text-sm font-semibold hover:bg-primary/90 disabled:opacity-50"
            >
              {editing ? (creating ? "Saving..." : "Save changes") : creating ? "Publishing..." : "Publish role"}
            </button>
          </div>
        </div>
      </Modal>

      <Modal open={!!published} onClose={() => setPublished(null)} title="Your role is live" size="md">
        {published && (
          <div className="space-y-5">
            <p className="text-on-surface-variant">
              Most first teammates come from people you can already reach. Send the link to your class, club or hackathon group. They can read it without an account.
            </p>
            <ShareButtons
              url={absoluteUrl(`/opportunities/${published.id}`)}
              text={`${startup.name} is looking for a ${published.title} (${compensationSummary(published).label}).`}
              subject={`${published.title} at ${startup.name}`}
            />
            <Link href="/feed?write=1" className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">
              Next, show what works so far
            </Link>
          </div>
        )}
      </Modal>

      <Modal
        open={!!pendingAction}
        onClose={() => setPendingAction(null)}
        title={pendingAction ? ACTION_COPY[pendingAction.status].title : ""}
        size="md"
      >
        {pendingAction && (
          <div className="space-y-4">
            <p className="text-sm text-on-surface-variant">
              <span className="text-white font-medium">{pendingAction.app.applicant?.name || "Applicant"}</span> for{" "}
              {pendingAction.app.opportunity?.title || "this role"}. {ACTION_COPY[pendingAction.status].help}
            </p>
            <div className="space-y-2">
              <label htmlFor="founder-note" className="text-sm text-on-surface-variant font-medium">
                Note to the applicant (optional)
              </label>
              <textarea
                id="founder-note"
                value={actionNote}
                onChange={(e) => setActionNote(e.target.value)}
                maxLength={1000}
                className="w-full bg-surface-container-high border border-white/10 rounded-xl p-3 text-sm text-white focus:border-white/40 focus:outline-none min-h-[110px] resize-none"
                placeholder="A line or two in your own words."
              />
              <p className="text-xs text-on-surface-variant">They see this on My Applications and in their notification.</p>
            </div>
            <div className="flex justify-end gap-3 pt-4 border-t border-white/5">
              <button
                type="button"
                onClick={() => setPendingAction(null)}
                className="px-4 py-2 text-sm text-on-surface-variant hover:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={updatingAppId === pendingAction.app.id}
                onClick={() => handleApplicationStatus(pendingAction.app.id, pendingAction.status, actionNote)}
                className={`px-6 py-2 rounded-xl text-sm font-semibold disabled:opacity-50 ${
                  pendingAction.status === "rejected"
                    ? "bg-red-500/80 text-white hover:bg-red-500"
                    : "bg-primary text-on-primary hover:bg-primary/90"
                }`}
              >
                {updatingAppId === pendingAction.app.id ? "Saving..." : ACTION_COPY[pendingAction.status].confirm}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
