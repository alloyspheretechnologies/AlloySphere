"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { profileService } from "@/lib/services/profile.service";
import { workflowService } from "@/lib/services/workflow.service";
import { toast } from "@/components/shared/toast";

interface Props {
  cohortId: string;
  cohortName: string;
  applicationsOpen: boolean;
  postponed?: boolean;
}

type Viewer =
  | { kind: "loading" }
  | { kind: "anon" }
  | { kind: "talent" }
  | { kind: "founder_no_startup" }
  | { kind: "founder"; profileId: string; startupId: string; startupName: string; isOwner: boolean }
  | { kind: "investor"; profileId: string };

const STATUS_COPY: Record<string, string> = {
  pending: "Application received. We reply to every founder before the cohort starts.",
  accepted: "You're in. Session links and your demo day slot will arrive by email and in your notifications.",
  waitlisted: "You're on the waitlist. We'll tell you as soon as a seat opens.",
  declined: "Not this time. Keep your fundraising profile updated: investors can still find you on Discover.",
};

/** Apply (founders) or RSVP (investors) for a cohort. */
export function CohortActions({ cohortId, cohortName, applicationsOpen, postponed = false }: Props) {
  const [viewer, setViewer] = useState<Viewer>({ kind: "loading" });
  const [application, setApplication] = useState<{ id: string; status: string; why_now: string; biggest_gap: string | null } | null>(null);
  const [rsvp, setRsvp] = useState(false);
  const [whyNow, setWhyNow] = useState("");
  const [gap, setGap] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data: prof } = await profileService.getCurrentProfile();
      if (cancelled) return;
      if (!prof) return setViewer({ kind: "anon" });
      const supabase = getSupabaseBrowserClient();
      if (prof.role === "founder") {
        const { startup, memberRole } = await workflowService.getWorkspaceContext(prof.id);
        if (cancelled) return;
        if (!startup) return setViewer({ kind: "founder_no_startup" });
        setViewer({ kind: "founder", profileId: prof.id, startupId: startup.id, startupName: startup.name, isOwner: memberRole === "owner" });
        const { data } = await supabase
          .from("cohort_applications")
          .select("id, status, why_now, biggest_gap")
          .eq("cohort_id", cohortId)
          .eq("startup_id", startup.id)
          .maybeSingle();
        if (!cancelled && data) {
          setApplication(data);
          setWhyNow(data.why_now);
          setGap(data.biggest_gap ?? "");
        }
      } else if (prof.role === "investor") {
        setViewer({ kind: "investor", profileId: prof.id });
        const { data } = await supabase
          .from("demo_day_rsvps")
          .select("id")
          .eq("cohort_id", cohortId)
          .eq("profile_id", prof.id)
          .maybeSingle();
        if (!cancelled) setRsvp(!!data);
      } else {
        setViewer({ kind: "talent" });
      }
    })().catch(() => setViewer({ kind: "anon" }));
    return () => {
      cancelled = true;
    };
  }, [cohortId]);

  const submit = async () => {
    if (viewer.kind !== "founder" || busy) return;
    if (whyNow.trim().length < 20) {
      toast.error("Tell us a little more (at least 20 characters) about why now.");
      return;
    }
    setBusy(true);
    try {
      const supabase = getSupabaseBrowserClient();
      const fields = { why_now: whyNow.trim(), biggest_gap: gap.trim() || null };
      const { data, error } = application
        ? await supabase.from("cohort_applications").update(fields).eq("id", application.id).select("id, status, why_now, biggest_gap").single()
        : await supabase
            .from("cohort_applications")
            .insert({ cohort_id: cohortId, startup_id: viewer.startupId, applicant_id: viewer.profileId, ...fields })
            .select("id, status, why_now, biggest_gap")
            .single();
      if (error) {
        toast.error(viewer.isOwner ? "Could not save your application. Applications may have closed." : "Only the startup's owner can apply.");
        return;
      }
      setApplication(data);
      toast.success(application ? "Application updated." : `Applied to ${cohortName}.`);
    } finally {
      setBusy(false);
    }
  };

  const toggleRsvp = async () => {
    if (viewer.kind !== "investor" || busy) return;
    setBusy(true);
    try {
      const supabase = getSupabaseBrowserClient();
      const { error } = rsvp
        ? await supabase.from("demo_day_rsvps").delete().eq("cohort_id", cohortId).eq("profile_id", viewer.profileId)
        : await supabase.from("demo_day_rsvps").insert({ cohort_id: cohortId, profile_id: viewer.profileId });
      if (error) {
        toast.error("Could not save your RSVP. Try again.");
        return;
      }
      setRsvp(!rsvp);
      toast.success(rsvp ? "RSVP removed." : "You're on the demo day list. We'll send the link before the day.");
    } finally {
      setBusy(false);
    }
  };

  const box = "rounded-2xl glass-panel p-6 sm:p-8 space-y-4";
  const button =
    "inline-flex items-center justify-center rounded-lg px-4 py-2.5 text-sm font-semibold bg-primary text-on-primary min-h-12 hover:opacity-90 disabled:opacity-60";

  if (viewer.kind === "loading") return <div className={box}><p className="text-sm text-on-surface-variant">Loading…</p></div>;

  if (postponed && !application && viewer.kind !== "talent") {
    return (
      <div className={box}>
        <h2 className="text-lg font-semibold text-white">Not open yet</h2>
        <p className="text-sm text-on-surface-variant">
          Applications and demo day RSVPs will open here once the new dates are set.
        </p>
        {rsvp && (
          <button type="button" onClick={toggleRsvp} disabled={busy} className={button}>
            {busy ? "Saving…" : "Cancel my RSVP"}
          </button>
        )}
      </div>
    );
  }

  if (viewer.kind === "anon") {
    return (
      <div className={box}>
        <h2 className="text-lg font-semibold text-white">Join in</h2>
        <p className="text-sm text-on-surface-variant">
          Founders apply with their AlloySphere startup profile. Investors RSVP for demo day. Both are free.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link href="/login" className={button}>Sign in to apply or RSVP</Link>
          <Link href="/role-selection" className="inline-flex items-center rounded-lg px-4 py-2.5 text-sm font-semibold border border-white/20 text-white">
            Create a free account
          </Link>
        </div>
      </div>
    );
  }

  if (viewer.kind === "talent") {
    return (
      <div className={box}>
        <p className="text-sm text-on-surface-variant">
          The cohort is for founders and investors. The startups taking part are often hiring: keep an eye on{" "}
          <Link href="/jobs" className="underline text-white">open roles</Link>.
        </p>
      </div>
    );
  }

  if (viewer.kind === "founder_no_startup") {
    return (
      <div className={box}>
        <p className="text-sm text-on-surface-variant">Create your startup profile first, then come back to apply.</p>
        <Link href="/startup/create" className={button}>Create your startup profile</Link>
      </div>
    );
  }

  if (viewer.kind === "investor") {
    return (
      <div className={box}>
        <h2 className="text-lg font-semibold text-white">Demo day</h2>
        <p className="text-sm text-on-surface-variant">
          {rsvp
            ? "You're on the list. We'll send the joining link and the founders' profiles a week before."
            : "RSVP to watch the founders pitch and get their profiles a week before. No obligation to invest."}
        </p>
        <button type="button" onClick={toggleRsvp} disabled={busy} className={button}>
          {busy ? "Saving…" : rsvp ? "Cancel my RSVP" : "RSVP for demo day"}
        </button>
      </div>
    );
  }

  // founder
  const editable = !application || application.status === "pending";
  return (
    <div className={box}>
      <h2 className="text-lg font-semibold text-white">
        {application ? `Your application for ${viewer.startupName}` : `Apply with ${viewer.startupName}`}
      </h2>
      {application && <p className="text-sm text-white/90">{STATUS_COPY[application.status] ?? application.status}</p>}
      {!applicationsOpen && !application ? (
        <p className="text-sm text-on-surface-variant">Applications for this cohort have closed.</p>
      ) : editable ? (
        <>
          <label className="block space-y-1.5">
            <span className="text-sm text-on-surface-variant">Why is now the right time to get investor-ready? (traction, plans, timeline)</span>
            <textarea
              value={whyNow}
              onChange={(e) => setWhyNow(e.target.value)}
              rows={4}
              maxLength={1500}
              className="w-full rounded-xl border border-white/10 bg-surface-container-high p-3 text-sm text-white focus:border-white/40 focus:outline-none"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-sm text-on-surface-variant">Biggest gap in your pitch today (optional)</span>
            <input
              value={gap}
              onChange={(e) => setGap(e.target.value)}
              maxLength={600}
              className="w-full rounded-xl border border-white/10 bg-surface-container-high p-3 text-sm text-white focus:border-white/40 focus:outline-none"
            />
          </label>
          <p className="text-xs text-on-surface-variant">
            Tip: fill in your <Link href="/workspace/fundraising" className="underline">investor profile</Link> and upload your deck to the{" "}
            <Link href="/workspace/data-room" className="underline">data room</Link> first. We read them when choosing the cohort.
          </p>
          <button type="button" onClick={submit} disabled={busy} className={button}>
            {busy ? "Saving…" : application ? "Update application" : "Apply for free"}
          </button>
        </>
      ) : null}
    </div>
  );
}
