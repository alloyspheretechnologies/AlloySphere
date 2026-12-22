"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "@/components/shared/toast";
import { COMMITMENTS, type AiSettings } from "@/lib/automation/types";
import { automationService } from "@/lib/services/automation.service";

const MODES = [
  { value: "off", label: "Off", detail: "You find and apply to roles yourself." },
  { value: "draft", label: "Prepare drafts", detail: "AI finds matches and writes the application. You approve each one." },
  { value: "auto", label: "Apply for me", detail: "AI applies within your limits and tells you every time." },
] as const;

const REASONS: Record<string, string> = {
  off: "Auto-apply is off. Choose a mode and save first.",
  not_ready: "Finish setting up your profile first.",
  no_skills: "Add skills to your profile first, so roles can be matched.",
  weekly_limit: "You have reached your weekly limit. It frees up over the next few days.",
  no_matches: "No new roles match your rules right now. We check again every day.",
  note_failed: "The AI could not write a note just now. Add a few lines about yourself below, or try again later.",
};

/** The person's own rules for auto-apply. */
export function AutoApplySettings({ profileId, onDrafts }: { profileId: string; onDrafts: () => void }) {
  const [saved, setSaved] = useState<AiSettings | null>(null);
  const [s, setS] = useState<AiSettings | null>(null);
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState<"save" | "run" | null>(null);

  useEffect(() => {
    automationService.getSettings(profileId).then(({ data, error: e }) => {
      if (e) return setError(true);
      setSaved(data);
      setS(data);
    });
  }, [profileId]);

  if (error) return <p role="alert" className="text-sm text-red-300">Could not load your auto-apply settings. Please refresh the page.</p>;
  if (!s || !saved) return <div className="h-48 rounded-2xl bg-white/5 animate-pulse" />;

  const set = (patch: Partial<AiSettings>) => setS({ ...s, ...patch });
  const dirty = JSON.stringify(s) !== JSON.stringify(saved);

  const save = async () => {
    setBusy("save");
    const { error: e } = await automationService.saveSettings(profileId, { ...s, apply_note: s.apply_note?.trim() || null });
    setBusy(null);
    if (e) return toast.error("Could not save. Please try again.");
    setSaved(s);
    toast.success(s.apply_mode === "off" ? "Auto-apply is off." : "Saved. We check for new roles every day.");
  };

  const run = async () => {
    setBusy("run");
    const { data, error: e } = await automationService.runAutopilot();
    setBusy(null);
    if (e || !data) return toast.error(e ?? "Something went wrong. Please try again.");
    if (data.sent) toast.success(`Applied to ${data.sent} ${data.sent === 1 ? "role" : "roles"}. See My Applications.`);
    else if (data.drafted) toast.success(`${data.drafted} ${data.drafted === 1 ? "draft is" : "drafts are"} ready above.`);
    else toast.info(REASONS[data.reason ?? "no_matches"]);
    if (data.sent || data.drafted) onDrafts();
  };

  const on = s.apply_mode !== "off";
  return (
    <section className="glass-panel rounded-2xl border border-white/10 p-5 sm:p-6 space-y-5">
      <div>
        <h2 className="text-lg font-bold text-white">Auto-apply</h2>
        <p className="text-sm text-on-surface-variant mt-1">
          Matching uses the skills on <Link href="/settings" className="underline hover:text-white">your profile</Link>. Founders see when an application was sent automatically.
        </p>
      </div>

      <fieldset className="grid md:grid-cols-3 gap-3">
        <legend className="sr-only">How auto-apply works</legend>
        {MODES.map((m) => (
          <label
            key={m.value}
            className={`rounded-xl border p-4 cursor-pointer focus-within:ring-2 focus-within:ring-white/40 ${s.apply_mode === m.value ? "border-primary bg-white/10" : "border-white/10 bg-white/[0.02] hover:border-white/20"}`}
          >
            <input type="radio" name="apply_mode" className="sr-only" checked={s.apply_mode === m.value} onChange={() => set({ apply_mode: m.value })} />
            <span className="block text-sm font-semibold text-white">{m.label}</span>
            <span className="block text-xs text-on-surface-variant mt-1">{m.detail}</span>
          </label>
        ))}
      </fieldset>

      {on && (
        <div className="space-y-5">
          <div className="grid sm:grid-cols-2 gap-5">
            <div>
              <label htmlFor="apply-score" className="text-sm font-medium text-white">Only roles that match at least {s.apply_min_score}%</label>
              <input id="apply-score" type="range" min={60} max={100} step={5} value={s.apply_min_score} onChange={(e) => set({ apply_min_score: Number(e.target.value) })} className="w-full mt-2 accent-white" />
            </div>
            <div>
              <label htmlFor="apply-limit" className="text-sm font-medium text-white">At most {s.apply_weekly_limit} a week</label>
              <input id="apply-limit" type="range" min={1} max={10} value={s.apply_weekly_limit} onChange={(e) => set({ apply_weekly_limit: Number(e.target.value) })} className="w-full mt-2 accent-white" />
            </div>
          </div>
          <div>
            <p className="text-sm font-medium text-white mb-2">Role types {s.apply_commitments.length === 0 && <span className="text-on-surface-variant font-normal">(any)</span>}</p>
            <div className="flex flex-wrap gap-2">
              {COMMITMENTS.map((c) => {
                const picked = s.apply_commitments.includes(c.value);
                return (
                  <button
                    key={c.value}
                    type="button"
                    aria-pressed={picked}
                    onClick={() => set({ apply_commitments: picked ? s.apply_commitments.filter((v) => v !== c.value) : [...s.apply_commitments, c.value] })}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border ${picked ? "bg-primary text-on-primary border-primary" : "border-white/10 text-on-surface-variant hover:text-white"}`}
                  >
                    {c.label}
                  </button>
                );
              })}
            </div>
          </div>
          <label className="flex items-start gap-3 text-sm text-on-surface-variant cursor-pointer">
            <input type="checkbox" className="mt-0.5 h-4 w-4 accent-white" checked={s.apply_include_unpaid} onChange={(e) => set({ apply_include_unpaid: e.target.checked })} />
            Include unpaid roles
          </label>
          <div>
            <label htmlFor="apply-note" className="text-sm font-medium text-white">What should founders know about you?</label>
            <textarea
              id="apply-note" rows={4} maxLength={1500} value={s.apply_note ?? ""} onChange={(e) => set({ apply_note: e.target.value })}
              placeholder="Projects you built, what you want to work on, when you can start…"
              className="w-full mt-2 bg-surface-container-high border border-white/10 rounded-xl p-3 text-sm text-white focus:border-white/40 focus:outline-none resize-y"
            />
            <p className="text-xs text-on-surface-variant mt-1">AI uses this and your profile, and nothing else, to write each note.</p>
          </div>
        </div>
      )}

      <div className="flex flex-wrap justify-end gap-3">
        {saved.apply_mode !== "off" && (
          <button type="button" onClick={run} disabled={busy !== null || dirty} className="px-4 py-2 rounded-xl border border-white/10 bg-white/5 text-sm font-semibold text-white hover:bg-white/10 disabled:opacity-50">
            {busy === "run" ? "Looking for roles…" : "Look for roles now"}
          </button>
        )}
        <button type="button" onClick={save} disabled={busy !== null || !dirty} className="px-5 py-2 rounded-xl bg-primary text-on-primary text-sm font-semibold hover:bg-primary/90 disabled:opacity-50">
          {busy === "save" ? "Saving…" : "Save"}
        </button>
      </div>
    </section>
  );
}
