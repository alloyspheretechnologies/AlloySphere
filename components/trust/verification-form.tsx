"use client";

import { useEffect, useState } from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { toast } from "@/components/shared/toast";

interface Row {
  status: "pending" | "verified" | "rejected";
  dpiit_number: string | null;
  company_website: string | null;
  founder_linkedin: string | null;
  note: string | null;
  reviewer_note: string | null;
}

const DPIIT = /^DIPP[0-9]{3,8}$/;
const WEBSITE = /^https?:\/\/[^\s]+$/;
const LINKEDIN = /^https:\/\/([a-z]+\.)?linkedin\.com\//;

/** Founder asks the AlloySphere team to verify their startup. */
export function VerificationForm({ startupId, defaultWebsite }: { startupId: string; defaultWebsite?: string | null }) {
  const [row, setRow] = useState<Row | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [dpiit, setDpiit] = useState("");
  const [website, setWebsite] = useState(defaultWebsite || "");
  const [linkedin, setLinkedin] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getSupabaseBrowserClient()
      .from("startup_verifications")
      .select("status, dpiit_number, company_website, founder_linkedin, note, reviewer_note")
      .eq("startup_id", startupId)
      .maybeSingle()
      .then(({ data }) => {
        if (data) {
          setRow(data as Row);
          setDpiit(data.dpiit_number ?? "");
          setWebsite(data.company_website ?? defaultWebsite ?? "");
          setLinkedin(data.founder_linkedin ?? "");
          setNote(data.note ?? "");
        }
        setLoaded(true);
      });
  }, [startupId, defaultWebsite]);

  const submit = async () => {
    const d = dpiit.trim().toUpperCase();
    const w = website.trim();
    const l = linkedin.trim();
    if (d && !DPIIT.test(d)) return toast.error("DPIIT numbers look like DIPP12345.");
    if (w && !WEBSITE.test(w)) return toast.error("Website must start with https://");
    if (l && !LINKEDIN.test(l)) return toast.error("Use your LinkedIn profile link, starting with https://www.linkedin.com/");
    if (!w && !l) return toast.error("Add at least your website or your LinkedIn so we can check who you are.");
    setSaving(true);
    try {
      const { data, error } = await getSupabaseBrowserClient()
        .from("startup_verifications")
        .upsert({ startup_id: startupId, dpiit_number: d || null, company_website: w || null, founder_linkedin: l || null, note: note.trim() || null })
        .select("status, dpiit_number, company_website, founder_linkedin, note, reviewer_note")
        .single();
      if (error) return toast.error("Could not send your details. Try again.");
      setRow(data as Row);
      toast.success("Sent. The AlloySphere team usually checks within 2 working days.");
    } finally {
      setSaving(false);
    }
  };

  if (!loaded) return null;

  const input = "w-full bg-surface-container-high border border-white/10 rounded-xl p-3 text-sm text-white focus:outline-none focus:border-white/40";

  return (
    <div className="pt-6 border-t border-white/10 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-white">Get verified</h2>
          <p className="text-sm text-on-surface-variant mt-1">
            Investors trust verified startups more. We check your website and LinkedIn, and your DPIIT (Startup India) number if you have one.
          </p>
        </div>
        {row && (
          <span
            className={`shrink-0 px-2.5 py-1 rounded-full text-xs font-semibold ${
              row.status === "verified"
                ? "bg-sky-400/15 text-sky-200"
                : row.status === "rejected"
                ? "bg-red-500/15 text-red-300"
                : "bg-yellow-500/15 text-yellow-200"
            }`}
          >
            {row.status === "verified" ? "Verified" : row.status === "rejected" ? "Not verified" : "Under review"}
          </span>
        )}
      </div>
      {row?.reviewer_note && <p className="text-sm text-white/90">Note from the team: {row.reviewer_note}</p>}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <label className="space-y-1.5">
          <span className="text-sm text-on-surface-variant">Company website</span>
          <input value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="https://yourstartup.in" className={input} />
        </label>
        <label className="space-y-1.5">
          <span className="text-sm text-on-surface-variant">Your LinkedIn profile</span>
          <input value={linkedin} onChange={(e) => setLinkedin(e.target.value)} placeholder="https://www.linkedin.com/in/you" className={input} />
        </label>
        <label className="space-y-1.5">
          <span className="text-sm text-on-surface-variant">DPIIT recognition number (optional)</span>
          <input value={dpiit} onChange={(e) => setDpiit(e.target.value)} placeholder="DIPP12345" className={input} />
        </label>
        <label className="space-y-1.5">
          <span className="text-sm text-on-surface-variant">Anything that helps us check (optional)</span>
          <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={600} placeholder="e.g. incubated at IIT Madras" className={input} />
        </label>
      </div>
      <p className="text-xs text-on-surface-variant">Editing these details sends your startup back for review.</p>
      <div className="flex justify-end">
        <button
          type="button"
          onClick={submit}
          disabled={saving}
          className="w-full sm:w-auto px-6 py-2.5 bg-white/10 text-white border border-white/20 rounded-xl text-sm font-semibold hover:bg-white/15 disabled:opacity-50"
        >
          {saving ? "Sending…" : row ? "Update and resubmit" : "Request verification"}
        </button>
      </div>
    </div>
  );
}
