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
export function FirstRunChecklist({
  role,
  profile,
  onSteps,
}: {
  role: string;
  profile: any;
  /** Told the steps once they load, so the page can show progress elsewhere. */
  onSteps?: (steps: ChecklistStep[]) => void;
}) {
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

  useEffect(() => {
    if (steps) onSteps?.(steps);
  }, [steps, onSteps]);

  if (!steps || hidden) return null;
  const p = progress(steps);
  if (p.done === p.total) return null;

  const hide = () => {
    try {
      localStorage.setItem(HIDE_KEY, profile.id);
    } catch {
      /* storage off */
    }
    setHidden(true);
  };

  return (
    <section className="glass-panel rounded-3xl p-5 md:p-7" aria-labelledby="first-run-title">
      <div className="mb-4 flex items-baseline justify-between gap-4">
        <h2 id="first-run-title" className="text-xl font-bold">
          Get set up
        </h2>
        <button type="button" onClick={hide} className="min-h-11 px-2 text-sm text-on-surface-variant hover:text-white">
          Hide
        </button>
      </div>
      <ol className="grid gap-x-8 sm:grid-cols-2">
        {steps.map((s) => (
          <li key={s.key} className="border-t border-white/10">
            <Link href={s.href} className="group flex items-center gap-4 py-3.5">
              <span
                aria-hidden="true"
                className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${
                  s.done ? "bg-sunshine text-graphite shadow-[0_3px_0_#b98a0b]" : "bg-black shadow-[var(--well)]"
                }`}
              >
                {s.done && <span className="material-symbols-outlined text-[20px]">check</span>}
              </span>
              <span className="min-w-0">
                <span className={`block font-medium ${s.done ? "text-on-surface-variant" : "underline-offset-4 group-hover:underline"}`}>
                  {s.label}
                  {s.done && <span className="sr-only"> (done)</span>}
                </span>
                {!s.done && <span className="block text-sm text-on-surface-variant">{s.hint}</span>}
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
