"use client";

import { useState } from "react";
import Link from "next/link";
import { DECK_NOTES, type PitchReport } from "@/lib/automation/pitch-report-types";

const FIT_STYLE = {
  match: { icon: "check_circle", className: "text-emerald-400", label: "Fits" },
  miss: { icon: "cancel", className: "text-red-400", label: "Does not fit" },
  unknown: { icon: "help", className: "text-on-surface-variant", label: "Unknown" },
} as const;

function List({ title, items }: { title: string; items: string[] }) {
  if (!items.length) return null;
  return (
    <div>
      <h4 className="text-sm font-semibold text-white mb-1.5">{title}</h4>
      <ul className="list-disc pl-5 space-y-1 text-sm text-on-surface-variant">
        {items.map((t, i) => <li key={i}>{t}</li>)}
      </ul>
    </div>
  );
}

export function PitchReportView({ report, startupSlug }: { report: PitchReport; startupSlug?: string | null }) {
  const facts = [
    ["Problem", report.problem],
    ["Solution", report.solution],
    ["Market", report.market],
    ["Business model", report.business_model],
    ["Team", report.team],
  ] as const;
  return (
    <div className="space-y-5">
      <p className="text-sm text-white">{report.summary}</p>
      <div>
        <h4 className="text-sm font-semibold text-white mb-1.5">Fit with your thesis</h4>
        <ul className="space-y-1 text-sm">
          {report.fit.map((f) => {
            const st = FIT_STYLE[f.status];
            return (
              <li key={f.label} className="flex items-start gap-2">
                <span className={`material-symbols-outlined text-[18px] ${st.className}`} role="img" aria-label={st.label}>{st.icon}</span>
                <span className="text-on-surface-variant"><span className="text-white">{f.label}:</span> {f.detail}</span>
              </li>
            );
          })}
        </ul>
      </div>
      <div className="grid lg:grid-cols-2 gap-5">
        <List title="Checked by AlloySphere" items={report.verified} />
        {report.claims.length > 0 && (
          <div>
            <h4 className="text-sm font-semibold text-white mb-1.5">Stated by the founder, not checked</h4>
            <ul className="list-disc pl-5 space-y-1 text-sm text-on-surface-variant">
              {report.claims.map((c, i) => <li key={i}>{c.claim} <span className="opacity-70">({c.source})</span></li>)}
            </ul>
          </div>
        )}
      </div>
      <dl className="space-y-2 text-sm">
        {facts.map(([k, v]) => (
          <div key={k} className="sm:grid sm:grid-cols-[130px_1fr] sm:gap-3">
            <dt className="text-white font-medium">{k}</dt>
            <dd className="text-on-surface-variant">{v}</dd>
          </div>
        ))}
      </dl>
      <div className="grid lg:grid-cols-2 gap-5">
        <List title="Strengths" items={report.strengths} />
        <List title="Concerns" items={report.concerns} />
        <List title="Missing" items={report.missing} />
        <List title="Questions to ask" items={report.questions} />
      </div>
      <p className="text-xs text-on-surface-variant border-t border-white/5 pt-3">
        {DECK_NOTES[report.deck.status]} Written by {report.written_by || "AI"} on{" "}
        {new Date(report.written_at).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}. It can be wrong and is not investment advice.
        {startupSlug && (
          <> <Link href={`/startup/${startupSlug}?tab=fundraising`} className="underline hover:text-white">Open the startup</Link></>
        )}
      </p>
    </div>
  );
}

interface PanelProps {
  startupSlug?: string | null;
  report?: PitchReport;
}

/** The private report on one pitch, or how to get one from the investor's own AI. */
export function PitchReportPanel({ startupSlug, report }: PanelProps) {
  const [open, setOpen] = useState(false);
  if (!report) {
    return (
      <p className="mt-3 rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3 text-sm text-on-surface-variant">
        No AI report yet. Ask your connected AI to write one, or{" "}
        <Link href="/automation" className="underline hover:text-white">connect your AI</Link>.
      </p>
    );
  }
  return (
    <div className="mt-3 rounded-xl border border-white/10 bg-white/[0.02]">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between gap-3 px-4 py-3 text-sm font-semibold text-white hover:bg-white/5 rounded-xl"
      >
        <span className="flex items-center gap-2">
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">description</span>
          AI report
        </span>
        <span className="material-symbols-outlined text-[20px] text-on-surface-variant" aria-hidden="true">{open ? "expand_less" : "expand_more"}</span>
      </button>
      {open && (
        <div className="px-4 pb-4 pt-1">
          <PitchReportView report={report} startupSlug={startupSlug} />
        </div>
      )}
    </div>
  );
}
