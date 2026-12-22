"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "@/components/shared/toast";
import { automationService } from "@/lib/services/automation.service";

/** Whether pitch reports are written on their own or only when asked. */
export function InvestorReportSettings({ profileId }: { profileId: string }) {
  const [on, setOn] = useState<boolean | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    automationService.getSettings(profileId).then(({ data, error }) => {
      if (error) toast.error("Could not load your setting. Please refresh the page.");
      else setOn(data.auto_report);
    });
  }, [profileId]);

  const change = async (next: boolean) => {
    setSaving(true);
    const { error } = await automationService.saveSettings(profileId, { auto_report: next });
    setSaving(false);
    if (error) return toast.error("Could not save. Please try again.");
    setOn(next);
    toast.success(next ? "New pitches will get a report." : "Reports are now written only when you ask.");
  };

  return (
    <section className="glass-panel rounded-2xl border border-white/10 p-5 sm:p-6">
      <h2 className="text-lg font-bold text-white">Pitch reports</h2>
      <p className="text-sm text-on-surface-variant mt-1">
        Only you see your reports. They describe the pitch and never tell you whether to invest. Fit uses the sectors, stages and ticket size in{" "}
        <Link href="/settings" className="underline hover:text-white">your settings</Link>.
      </p>
      <label className="flex items-start gap-3 text-sm text-white cursor-pointer mt-4">
        <input type="checkbox" className="mt-0.5 h-4 w-4 accent-white" checked={on ?? false} disabled={on === null || saving} onChange={(e) => change(e.target.checked)} />
        <span>
          Write a report for each new pitch when I open my pitches
          <span className="block text-xs text-on-surface-variant mt-0.5">When this is off, use the AI report button on any pitch.</span>
        </span>
      </label>
      <Link href="/pitch-requests" className="inline-block mt-5 px-5 py-2 rounded-xl bg-primary text-on-primary text-sm font-semibold hover:bg-primary/90">
        Open my pitches
      </Link>
    </section>
  );
}
