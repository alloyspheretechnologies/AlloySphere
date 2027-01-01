"use client";

import { useEffect, useState } from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { founderSteps, investorSteps, talentSteps, type ChecklistStep } from "@/lib/onboarding/first-run";
import { COHORT_SLUG } from "@/lib/cohort";

/** Kept from the old checklist, so anyone who already hid it stays without it. */
const HIDE_KEY = "alloysphere_checklist_hidden";

/** The signed-in person's setup steps, and whether they chose not to see them. */
export function useSetupSteps(role: string, profile: any) {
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
        const [roles, updates, members] = id
          ? await Promise.all([
              count(supabase.from("opportunities").select("id", { count: "exact", head: true }).eq("startup_id", id)),
              count(supabase.from("startup_updates").select("id", { count: "exact", head: true }).eq("startup_id", id)),
              count(supabase.from("startup_members").select("id", { count: "exact", head: true }).eq("startup_id", id).eq("status", "active")),
            ])
          : [0, 0, 0];
        if (cancelled) return;
        setSteps(founderSteps({ hasStartup: !!id, roles, updates, teamSize: Math.max(members, startup?.team_size ?? 0) }));
      } else if (role === "investor") {
        const [{ data: ip }, shortlisted, rsvped, openCohorts] = await Promise.all([
          supabase.from("investor_profiles").select("investment_thesis, preferred_industries, preferred_stages").eq("user_id", profile.id).maybeSingle(),
          count(supabase.from("saved_startups").select("id", { count: "exact", head: true }).eq("user_id", profile.id)),
          count(supabase.from("demo_day_rsvps").select("id", { count: "exact", head: true }).eq("profile_id", profile.id)),
          count(supabase.from("cohorts").select("id", { count: "exact", head: true }).eq("slug", COHORT_SLUG).or("applications_open.eq.true,starts_on.not.is.null")),
        ]);
        if (cancelled) return;
        setSteps(
          investorSteps(
            {
              hasThesis: !!ip?.investment_thesis?.trim(),
              hasPreferences: (ip?.preferred_industries?.length ?? 0) > 0 || (ip?.preferred_stages?.length ?? 0) > 0,
              shortlisted,
              rsvped: rsvped > 0,
              demoDayOpen: openCohorts > 0,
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

  const hide = () => {
    try {
      localStorage.setItem(HIDE_KEY, profile.id);
    } catch {
      /* storage off: hides for this visit */
    }
    setHidden(true);
  };

  return { steps, hidden, hide };
}
