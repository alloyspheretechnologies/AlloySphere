"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { DECK_NOTES, type PitchReport } from "@/lib/automation/pitch-report-types";
import { automationService } from "@/lib/services/automation.service";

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
        {DECK_NOTES[report.deck.status]} Written by AI on{" "}
        {new Date(report.written_at).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}. It can be wrong and is not investment advice.
        {startupSlug && (
          <> <Link href={`/startup/${startupSlug}?tab=fundraising`} className="underline hover:text-white">Open the startup</Link></>
        )}
      </p>
    </div>
  );
}

interface PanelProps {
  pitchRequestId: string;
  startupSlug?: string | null;
  initial?: PitchReport;
  /** Write a report straight away when there is none. */
  auto?: boolean;
}

/** The AI report on one pitch, for the investor who received it. */
export function PitchReportPanel({ pitchRequestId, startupSlug, initial, auto }: PanelProps) {
  const [report, setReport] = useState<PitchReport | undefined>(initial);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);

  const write = async () => {
    setOpen(true);
    setLoading(true);
    setError(null);
    const { data, error: e } = await automationService.writeReport(pitchRequestId);
    setLoading(false);
    if (data) setReport(data.report);
    else setError(e);
  };

  useEffect(() => {
    if (!auto || report || started.current) return;
    started.current = true;
    void write();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auto]);

  return (
    <div className="mt-3 rounded-xl border border-white/10 bg-white/[0.02]">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => (report || loading || error ? setOpen(!open) : void write())}
        className="w-full flex items-center justify-between gap-3 px-4 py-3 text-sm font-semibold text-white hover:bg-white/5 rounded-xl"
      >
        <span className="flex items-center gap-2">
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">auto_awesome</span>
          {report ? "AI report" : loading ? "Writing the AI report…" : "Get an AI report"}
        </span>
        {(report || loading || error) && (
          <span className="material-symbols-outlined text-[20px] text-on-surface-variant" aria-hidden="true">{open ? "expand_less" : "expand_more"}</span>
        )}
      </button>
      {open && (
        <div className="px-4 pb-4 pt-1 space-y-4">
          {loading && (
            <div className="space-y-2" role="status" aria-live="polite">
              <p className="text-xs text-on-surface-variant">Reading the pitch. This can take half a minute.</p>
              <div className="h-3 w-11/12 rounded bg-white/5 animate-pulse" />
              <div className="h-3 w-9/12 rounded bg-white/5 animate-pulse" />
              <div className="h-3 w-10/12 rounded bg-white/5 animate-pulse" />
            </div>
          )}
          {error && <p role="alert" className="rounded-xl border border-red-400/20 bg-red-500/5 p-3 text-sm text-red-200">{error}</p>}
          {report && !loading && <PitchReportView report={report} startupSlug={startupSlug} />}
          {(report || error) && !loading && (
            <button type="button" onClick={write} className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-xs text-white hover:bg-white/10">
              {report ? "Write it again" : "Try again"}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
