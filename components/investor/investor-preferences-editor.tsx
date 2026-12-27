"use client";

import { Icon } from "@/components/ui/icon";
import { useState } from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { Modal } from "@/components/shared/modal";
import { toast } from "@/components/shared/toast";
import { INVESTOR_INDUSTRIES, INVESTOR_STAGES, INVESTOR_TICKET_SIZES } from "@/lib/investor-options";
import { cleanLink, LINK_HELP } from "@/lib/links";

interface InvestorPreferences {
  firm_name: string | null;
  investment_thesis: string | null;
  check_size_min: number | null;
  check_size_max: number | null;
  preferred_stages: string[] | null;
  preferred_industries: string[] | null;
  website: string | null;
}

const inputClass =
  "w-full bg-surface-container-high border border-white/10 rounded-xl p-3 text-sm text-white focus:border-white/40 focus:outline-none";

/**
 * Lets an investor update the criteria founders see (firm, thesis, ticket size,
 * stages, industries) after onboarding.
 */
export function InvestorPreferencesEditor({
  profileId,
  initial,
  onSaved,
}: {
  profileId: string;
  initial: InvestorPreferences | null;
  onSaved: (prefs: InvestorPreferences) => void;
}) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [firm, setFirm] = useState(initial?.firm_name ?? "");
  const [thesis, setThesis] = useState(initial?.investment_thesis ?? "");
  const [website, setWebsite] = useState(initial?.website ?? "");
  const [stages, setStages] = useState<string[]>(initial?.preferred_stages ?? []);
  const [industries, setIndustries] = useState<string[]>(initial?.preferred_industries ?? []);
  const [ticket, setTicket] = useState<number | null>(() => {
    const i = INVESTOR_TICKET_SIZES.findIndex(
      (t) => t.min === Number(initial?.check_size_min) && t.max === Number(initial?.check_size_max)
    );
    return i >= 0 ? i : null;
  });

  const toggle = (list: string[], value: string, set: (v: string[]) => void) =>
    set(list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);

  const save = async () => {
    if (saving) return;
    const site = cleanLink(website);
    if (site === undefined) {
      toast.error(`Website: ${LINK_HELP}`);
      return;
    }
    setSaving(true);
    try {
      const t = ticket !== null ? INVESTOR_TICKET_SIZES[ticket] : null;
      const prefs: InvestorPreferences = {
        firm_name: firm.trim() || null,
        investment_thesis: thesis.trim() || null,
        website: site,
        check_size_min: t?.min ?? null,
        check_size_max: t?.max ?? null,
        preferred_stages: stages,
        preferred_industries: industries,
      };
      const supabase = getSupabaseBrowserClient();
      const { error } = await supabase
        .from("investor_profiles")
        .upsert({ user_id: profileId, ...prefs }, { onConflict: "user_id" });
      if (error) {
        toast.error("Could not save your preferences. Please try again.");
        return;
      }
      toast.success("Investment preferences updated.");
      onSaved(prefs);
      setOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const chip = (active: boolean) =>
    `px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
      active ? "bg-graphite text-cloud border-graphite" : "bg-white/5 border-white/10 text-on-surface-variant hover:border-white/20"
    }`;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="px-4 py-2 bg-primary text-on-primary rounded-xl text-sm font-semibold hover:bg-primary/90 transition-colors flex items-center gap-2"
      >
        <Icon name="tune" className="text-[18px]" /> Edit investment preferences
      </button>

      <Modal open={open} onClose={() => setOpen(false)} title="Investment preferences" size="lg">
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label htmlFor="pref-firm" className="text-sm text-on-surface-variant font-medium">Firm / fund</label>
              <input id="pref-firm" value={firm} onChange={(e) => setFirm(e.target.value)} maxLength={120} className={inputClass} placeholder="Leave empty if you invest as an angel" />
            </div>
            <div className="space-y-2">
              <label htmlFor="pref-site" className="text-sm text-on-surface-variant font-medium">Website</label>
              <input id="pref-site" type="url" value={website} onChange={(e) => setWebsite(e.target.value)} maxLength={300} className={inputClass} placeholder="https://..." />
            </div>
          </div>

          <div className="space-y-2">
            <label htmlFor="pref-thesis" className="text-sm text-on-surface-variant font-medium">Investment thesis</label>
            <textarea id="pref-thesis" value={thesis} onChange={(e) => setThesis(e.target.value)} maxLength={2000} className={`${inputClass} min-h-[100px] resize-none`} placeholder="What you invest in and how you help founders" />
          </div>

          <fieldset className="space-y-2">
            <legend className="text-sm text-on-surface-variant font-medium mb-2">Ticket size</legend>
            <div className="flex flex-wrap gap-2">
              {INVESTOR_TICKET_SIZES.map((t, i) => (
                <button key={t.label} type="button" aria-pressed={ticket === i} onClick={() => setTicket(ticket === i ? null : i)} className={chip(ticket === i)}>
                  {t.label}
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset className="space-y-2">
            <legend className="text-sm text-on-surface-variant font-medium mb-2">Stages</legend>
            <div className="flex flex-wrap gap-2">
              {INVESTOR_STAGES.map((s) => (
                <button key={s.value} type="button" aria-pressed={stages.includes(s.value)} onClick={() => toggle(stages, s.value, setStages)} className={chip(stages.includes(s.value))}>
                  {s.label}
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset className="space-y-2">
            <legend className="text-sm text-on-surface-variant font-medium mb-2">Industries</legend>
            <div className="flex flex-wrap gap-2">
              {INVESTOR_INDUSTRIES.map((ind) => (
                <button key={ind} type="button" aria-pressed={industries.includes(ind)} onClick={() => toggle(industries, ind, setIndustries)} className={chip(industries.includes(ind))}>
                  {ind}
                </button>
              ))}
            </div>
          </fieldset>

          <div className="flex justify-end gap-3 pt-4 border-t border-white/5">
            <button type="button" onClick={() => setOpen(false)} className="px-4 py-2 text-sm text-on-surface-variant hover:text-white">
              Cancel
            </button>
            <button type="button" onClick={save} disabled={saving} className="px-6 py-2 bg-primary text-on-primary rounded-xl text-sm font-semibold hover:bg-primary/90 disabled:opacity-50">
              {saving ? "Saving..." : "Save preferences"}
            </button>
          </div>
        </div>
      </Modal>
    </>
  );
}
