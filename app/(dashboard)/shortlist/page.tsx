"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { profileService } from "@/lib/services/profile.service";
import { fundraisingService } from "@/lib/services/fundraising.service";
import { OptimizedImage } from "@/components/shared/optimized-image";
import { toast } from "@/components/shared/toast";
import {
  PIPELINE_STAGES,
  ROUND_TYPES,
  formatMoney,
  keyMetrics,
  labelFor,
  type PipelineStage,
  type StartupFundraising,
} from "@/lib/fundraising";

interface Row {
  id: string;
  startup_id: string;
  notes: string | null;
  pipeline_stage: PipelineStage;
  created_at: string;
  updated_at: string;
  startup: any;
}

export default function ShortlistPage() {
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<Row[]>([]);
  const [fundraising, setFundraising] = useState<Map<string, StartupFundraising>>(new Map());
  const [stage, setStage] = useState<"all" | PipelineStage>("all");
  const [notesDraft, setNotesDraft] = useState<Record<string, string>>({});
  const [savingNote, setSavingNote] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const { data: prof } = await profileService.getCurrentProfile();
        if (!prof) return;
        const { data, error } = await fundraisingService.listShortlist(prof.id);
        if (error) throw error;
        const list = (data as any[]).map((r) => ({ ...r, startup: Array.isArray(r.startup) ? r.startup[0] : r.startup })) as Row[];
        setRows(list);
        setNotesDraft(Object.fromEntries(list.map((r) => [r.id, r.notes ?? ""])));
        const { data: fr } = await fundraisingService.getMany(list.map((r) => r.startup_id));
        setFundraising(fr);
      } catch (e) {
        console.error(e);
        toast.error("Couldn't load your shortlist.");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: rows.length };
    rows.forEach((r) => (c[r.pipeline_stage] = (c[r.pipeline_stage] ?? 0) + 1));
    return c;
  }, [rows]);

  const visible = stage === "all" ? rows : rows.filter((r) => r.pipeline_stage === stage);

  const moveTo = async (row: Row, next: PipelineStage) => {
    const prev = row.pipeline_stage;
    setRows((rs) => rs.map((r) => (r.id === row.id ? { ...r, pipeline_stage: next } : r)));
    const { error } = await fundraisingService.updateShortlist(row.id, { pipeline_stage: next });
    if (error) {
      setRows((rs) => rs.map((r) => (r.id === row.id ? { ...r, pipeline_stage: prev } : r)));
      toast.error("Couldn't update the stage.");
    }
  };

  const saveNote = async (row: Row) => {
    const value = (notesDraft[row.id] ?? "").trim().slice(0, 2000);
    if (value === (row.notes ?? "")) return;
    setSavingNote(row.id);
    const { error } = await fundraisingService.updateShortlist(row.id, { notes: value || null });
    setSavingNote(null);
    if (error) {
      toast.error("Couldn't save the note.");
      return;
    }
    setRows((rs) => rs.map((r) => (r.id === row.id ? { ...r, notes: value || null } : r)));
    toast.success("Note saved.");
  };

  const remove = async (row: Row) => {
    if (!confirm(`Remove ${row.startup?.name || "this startup"} from your shortlist?`)) return;
    const { error } = await fundraisingService.removeFromShortlist(row.id);
    if (error) {
      toast.error("Couldn't remove it.");
      return;
    }
    setRows((rs) => rs.filter((r) => r.id !== row.id));
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-8 h-8 border-2 border-white/20 border-t-white rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="w-full max-w-[1200px] mx-auto animate-in fade-in pb-12">
      <header className="mb-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-on-surface">Shortlist</h1>
          <p className="text-on-surface-variant mt-2 max-w-2xl">
            Startups you saved, with your own pipeline stage and private notes. Founders never see this page.
          </p>
        </div>
        <Link href="/discover" className="px-4 py-2 rounded-xl bg-primary text-on-primary text-sm font-semibold hover:bg-primary/90 text-center">
          Find more startups
        </Link>
      </header>

      <div className="flex gap-2 mb-6 flex-wrap" role="group" aria-label="Filter by pipeline stage">
        {[{ value: "all", label: "All" }, ...PIPELINE_STAGES].map((s) => (
          <button
            key={s.value}
            onClick={() => setStage(s.value as typeof stage)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
              stage === s.value ? "bg-primary text-on-primary border-primary" : "bg-surface-container-high border-white/10 text-on-surface-variant hover:border-white/20"
            }`}
          >
            {s.label} ({counts[s.value] ?? 0})
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <div className="glass-panel p-12 rounded-2xl border border-white/10 text-center">
          <span aria-hidden="true" className="material-symbols-outlined text-[48px] text-on-surface-variant mb-4 block">bookmarks</span>
          <h2 className="text-lg font-bold text-white mb-2">{rows.length === 0 ? "Your shortlist is empty" : "Nothing at this stage"}</h2>
          <p className="text-sm text-on-surface-variant mb-6">
            {rows.length === 0 ? "Use the bookmark on any startup in Deal Flow to add it here." : "Move startups between stages as your conversations progress."}
          </p>
          {rows.length === 0 && (
            <Link href="/discover" className="px-6 py-2 bg-primary text-on-primary rounded-xl text-sm font-semibold hover:bg-primary/90 inline-block">
              Open Deal Flow
            </Link>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {visible.map((row) => {
            const s = row.startup || {};
            const f = fundraising.get(row.startup_id);
            const metrics = keyMetrics(f).slice(0, 3);
            return (
              <article key={row.id} className="glass-panel p-5 rounded-2xl border border-white/10">
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                  <div className="flex gap-4 items-start min-w-0">
                    <Link href={`/startup/${s.slug}?tab=fundraising`} className="shrink-0">
                      {s.logo_url ? (
                        <OptimizedImage src={s.logo_url} alt={`${s.name} logo`} width={48} height={48} className="w-12 h-12 rounded-xl object-cover border border-white/10" />
                      ) : (
                        <div className="w-12 h-12 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-lg font-bold text-white">
                          {(s.name || "S").charAt(0)}
                        </div>
                      )}
                    </Link>
                    <div className="min-w-0">
                      <h2 className="text-base font-bold text-white">
                        <Link href={`/startup/${s.slug}?tab=fundraising`} className="hover:underline">{s.name || "Startup"}</Link>
                      </h2>
                      <p className="text-xs text-on-surface-variant capitalize">
                        {[s.industry, s.stage?.replace("_", " ")].filter(Boolean).join(" • ")}
                      </p>
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {f?.is_raising && (
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/20">
                            Raising{f.ask_amount ? ` ${formatMoney(f.ask_amount, f.currency)}` : ""}
                            {f.round_type ? ` • ${labelFor(ROUND_TYPES, f.round_type)}` : ""}
                          </span>
                        )}
                        {metrics.map((m) => (
                          <span key={m.label} className="px-2 py-0.5 rounded-full text-[11px] bg-white/5 text-on-surface-variant border border-white/10">
                            {m.value} {m.label.toLowerCase()}
                          </span>
                        ))}
                        {!f && <span className="text-[11px] text-on-surface-variant">No investor profile shared yet</span>}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <label htmlFor={`stage-${row.id}`} className="sr-only">Pipeline stage</label>
                    <select
                      id={`stage-${row.id}`}
                      value={row.pipeline_stage}
                      onChange={(e) => moveTo(row, e.target.value as PipelineStage)}
                      className="bg-surface-container-high border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none appearance-none"
                    >
                      {PIPELINE_STAGES.map((p) => (
                        <option key={p.value} value={p.value}>{p.label}</option>
                      ))}
                    </select>
                    <button onClick={() => remove(row)} aria-label={`Remove ${s.name} from shortlist`} className="p-2 text-on-surface-variant hover:text-red-400 rounded-lg">
                      <span aria-hidden="true" className="material-symbols-outlined text-[18px]">bookmark_remove</span>
                    </button>
                  </div>
                </div>
                <div className="mt-4">
                  <label htmlFor={`note-${row.id}`} className="text-xs text-on-surface-variant font-medium">Private notes</label>
                  <textarea
                    id={`note-${row.id}`}
                    value={notesDraft[row.id] ?? ""}
                    onChange={(e) => setNotesDraft((d) => ({ ...d, [row.id]: e.target.value }))}
                    onBlur={() => saveNote(row)}
                    maxLength={2000}
                    className="mt-1 w-full bg-surface-container-high border border-white/10 rounded-xl p-3 text-sm text-white focus:border-white/40 focus:outline-none min-h-[70px] resize-y"
                    placeholder="Thesis fit, questions for the founders, next step..."
                  />
                  <div className="text-[11px] text-on-surface-variant mt-1">
                    {savingNote === row.id ? "Saving..." : `Saved ${new Date(row.created_at).toLocaleDateString()} • notes save when you click away`}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
