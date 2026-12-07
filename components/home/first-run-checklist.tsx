"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  founderSteps,
  investorSteps,
  progress,
  talentSteps,
  type ChecklistStep,
} from "@/lib/onboarding/first-run";

const HIDE_KEY = "alloysphere_checklist_hidden";

/** "Get set up" checklist on Home, per role. Hides itself once everything is done. */
export function FirstRunChecklist({ role, profile }: { role: string; profile: any }) {
  const [steps, setSteps] = useState<ChecklistStep[] | null>(null);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    try {
      setHidden(localStorage.getItem(HIDE_KEY) === profile?.id);
    } catch {
      /* storage off */
    }
  }, [profile?.id]);

  useEffect(() => {
    if (!profile?.id) return;
    let cancelled = false;
    const supabase = getSupabaseBrowserClient();
    const count = async (q: PromiseLike<{ count: number | null }>) => (await q).count ?? 0;

    (async () => {
      if (role === "founder") {
        const { data: startup } = await supabase
          .from("startups")
          .select("id, team_size")
          .eq("owner_id", profile.id)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        const id = startup?.id;
        const [fr, docs, roles, members, verif, cohort] = id
          ? await Promise.all([
              count(supabase.from("startup_fundraising").select("startup_id", { count: "exact", head: true }).eq("startup_id", id)),
              count(supabase.from("startup_documents").select("id", { count: "exact", head: true }).eq("startup_id", id)),
              count(supabase.from("opportunities").select("id", { count: "exact", head: true }).eq("startup_id", id)),
              count(supabase.from("startup_members").select("id", { count: "exact", head: true }).eq("startup_id", id).eq("status", "active")),
              count(supabase.from("startup_verifications").select("startup_id", { count: "exact", head: true }).eq("startup_id", id)),
              count(supabase.from("cohort_applications").select("id", { count: "exact", head: true }).eq("startup_id", id)),
            ])
          : [0, 0, 0, 0, 0, 0];
        if (cancelled) return;
        setSteps(
          founderSteps({
            hasBio: !!profile.bio,
            hasStartup: !!id,
            hasFundraising: fr > 0,
            documents: docs,
            roles,
            teamSize: Math.max(members, startup?.team_size ?? 0),
            verificationRequested: verif > 0,
            cohortApplied: cohort > 0,
          })
        );
      } else if (role === "investor") {
        const [{ data: ip }, shortlisted, rsvped] = await Promise.all([
          supabase.from("investor_profiles").select("investment_thesis, preferred_industries, preferred_stages").eq("user_id", profile.id).maybeSingle(),
          count(supabase.from("saved_startups").select("id", { count: "exact", head: true }).eq("user_id", profile.id)),
          count(supabase.from("demo_day_rsvps").select("id", { count: "exact", head: true }).eq("profile_id", profile.id)),
        ]);
        if (cancelled) return;
        setSteps(
          investorSteps(
            {
              hasThesis: !!ip?.investment_thesis?.trim(),
              hasPreferences: (ip?.preferred_industries?.length ?? 0) > 0 || (ip?.preferred_stages?.length ?? 0) > 0,
              shortlisted,
              rsvped: rsvped > 0,
            },
            profile.id
          )
        );
      } else {
        const [saved, apps] = await Promise.all([
          count(supabase.from("saved_opportunities").select("id", { count: "exact", head: true }).eq("user_id", profile.id)),
          count(supabase.from("applications").select("id", { count: "exact", head: true }).eq("applicant_id", profile.id)),
        ]);
        if (cancelled) return;
        setSteps(
          talentSteps({
            skills: (profile.skills ?? []).length,
            hasHeadline: !!profile.headline?.trim(),
            hasLinks: !!(profile.github_url || profile.linkedin_url || profile.portfolio_url),
            hasResume: !!profile.resume_url,
            saved,
            applications: apps,
          })
        );
      }
    })().catch(() => setSteps(null));

    return () => {
      cancelled = true;
    };
  }, [role, profile]);

  if (!steps || hidden) return null;
  const p = progress(steps);
  if (p.done === p.total) return null;
  const next = steps.find((s) => !s.done);

  const hide = () => {
    try {
      localStorage.setItem(HIDE_KEY, profile.id);
    } catch {
      /* storage off */
    }
    setHidden(true);
  };

  return (
    <section className="glass-panel rounded-2xl border border-white/10 p-5 md:p-6" aria-labelledby="first-run-title">
      <div className="flex items-start justify-between gap-4 mb-4">
        <div>
          <h2 id="first-run-title" className="text-lg font-bold text-white">Get set up</h2>
          <p className="text-sm text-on-surface-variant">
            {p.done} of {p.total} done
            {next ? <> · Next: <Link href={next.href} className="text-white underline">{next.label}</Link></> : null}
          </p>
        </div>
        <button type="button" onClick={hide} className="text-xs text-on-surface-variant hover:text-white">Hide</button>
      </div>
      <div className="h-1.5 rounded-full bg-white/10 mb-4 overflow-hidden" role="progressbar" aria-valuenow={p.percent} aria-valuemin={0} aria-valuemax={100}>
        <div className="h-full bg-[#FFC83D]" style={{ width: `${p.percent}%` }} />
      </div>
      <ol className="grid gap-2 sm:grid-cols-2">
        {steps.map((s) => (
          <li key={s.key}>
            <Link
              href={s.href}
              className={`flex gap-3 rounded-xl border p-3 transition-colors ${s.done ? "border-white/5 opacity-60" : "border-white/10 hover:border-white/30"}`}
            >
              <span aria-hidden="true" className={`material-symbols-outlined text-[20px] ${s.done ? "text-emerald-400" : "text-on-surface-variant"}`}>
                {s.done ? "check_circle" : "radio_button_unchecked"}
              </span>
              <span className="min-w-0">
                <span className={`block text-sm font-medium ${s.done ? "line-through text-on-surface-variant" : "text-white"}`}>{s.label}</span>
                {!s.done && <span className="block text-xs text-on-surface-variant">{s.hint}</span>}
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
