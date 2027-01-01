"use client";

import { Icon } from "@/components/ui/icon";
import { useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "@/components/shared/toast";
import { ACTION_LABELS, type ActionKind, type AiAction } from "@/lib/automation/types";
import { isEdit } from "@/lib/automation/edits";
import { useAuthStore } from "@/lib/store/useAuthStore";
import { automationService } from "@/lib/services/automation.service";
import { DraftFields } from "./draft-fields";
import { EditReview, RemovalReview } from "./edit-review";

const RESULT_LINK: Record<ActionKind, string> = {
  startup_update: "/startup",
  job_post: "/workspace/recruitment",
  application_decision: "/workspace/recruitment",
  investor_pitch: "/pitch-requests",
  job_application: "/applications",
  profile_edit: "/settings",
  startup_edit: "/workspace/settings",
  update_edit: "/startup",
  update_delete: "/startup",
  role_edit: "/workspace/recruitment",
  role_delete: "/workspace/recruitment",
};

function DraftCard({ action, onDone }: { action: AiAction; onDone: (status: "approved" | "rejected") => void }) {
  const [payload, setPayload] = useState(action.payload);
  const [busy, setBusy] = useState<"approve" | "reject" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const meta = ACTION_LABELS[action.kind];
  const edited = payload !== action.payload;
  const { kind } = action;
  const removes = kind === "update_delete" || kind === "role_delete";
  const syncSession = useAuthStore((s) => s.syncSession);

  const decide = async (decision: "approve" | "reject") => {
    setBusy(decision);
    setError(null);
    const { error: e } = await automationService.decide(action.id, decision, decision === "approve" && edited ? payload : undefined);
    setBusy(null);
    if (e) return setError(e);
    toast.success(decision === "approve" ? `${meta.done}.` : "Draft removed.");
    // The name in the menu comes from the session.
    if (decision === "approve" && kind === "profile_edit") void syncSession();
    onDone(decision === "approve" ? "approved" : "rejected");
  };

  return (
    <li className="rounded-2xl border border-white/10 bg-white/[0.02] p-4 sm:p-5 space-y-4">
      <div className="flex items-start gap-3">
        <Icon name={meta.icon} className="text-on-surface-variant" />
        <div className="min-w-0">
          <h3 className="text-sm font-bold text-white break-words">{action.summary}</h3>
          <p className="text-xs text-on-surface-variant mt-0.5">
            {meta.label}, drafted by {action.source === "autopilot" ? "auto-apply" : action.client_name || "your AI"}, {new Date(action.created_at).toLocaleDateString(undefined, { day: "numeric", month: "short" })}
          </p>
        </div>
      </div>
      {isEdit(kind) ? (
        <EditReview id={action.id} kind={kind} payload={payload} onChange={setPayload} />
      ) : kind === "update_delete" || kind === "role_delete" ? (
        <RemovalReview kind={kind} payload={payload} onChange={setPayload} />
      ) : (
        <DraftFields id={action.id} kind={kind} payload={payload} onChange={setPayload} />
      )}
      {error && (
        <p role="alert" className="rounded-xl border border-red-400/20 bg-red-500/5 p-3 text-sm text-red-200">{error}</p>
      )}
      <div className="flex justify-end gap-3">
        <button
          type="button"
          onClick={() => decide("reject")}
          disabled={busy !== null}
          className="px-4 py-2 rounded-xl border border-white/10 text-sm font-semibold text-on-surface-variant hover:text-white disabled:opacity-50"
        >
          {busy === "reject" ? "Removing…" : "Discard"}
        </button>
        <button
          type="button"
          onClick={() => decide("approve")}
          disabled={busy !== null}
          className={`px-5 py-2 rounded-xl text-sm font-semibold disabled:opacity-50 ${
            removes ? "border border-red-400/40 text-red-300 hover:bg-red-500/10" : "bg-primary text-on-primary hover:bg-primary/90"
          }`}
        >
          {busy === "approve" ? (removes ? "Deleting…" : isEdit(kind) ? "Saving…" : "Sending…") : meta.approve}
        </button>
      </div>
    </li>
  );
}

/** Drafts an AI prepared. The person reads, edits, and approves or discards each one. */
export function ApprovalInbox({ profileId, role }: { profileId: string; role: string }) {
  const [pending, setPending] = useState<AiAction[] | null>(null);
  const [recent, setRecent] = useState<AiAction[]>([]);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    automationService.listActions(profileId).then((r) => {
      if (cancelled) return;
      if (r.error) setError(true);
      setPending(r.pending);
      setRecent(r.recent);
    });
    return () => {
      cancelled = true;
    };
  }, [profileId]);

  const done = (action: AiAction, status: "approved" | "rejected") => {
    setPending((prev) => (prev ?? []).filter((a) => a.id !== action.id));
    setRecent((prev) => [{ ...action, status, decided_at: new Date().toISOString() }, ...prev].slice(0, 10));
  };

  return (
    <section className="glass-panel rounded-2xl border border-white/10 p-5 sm:p-6">
      <h2 className="text-lg font-bold text-white">
        Waiting for your approval{pending?.length ? ` (${pending.length})` : ""}
      </h2>
      {error ? (
        <p role="alert" className="text-sm text-red-300 mt-3">Could not load your drafts. Please refresh the page.</p>
      ) : pending === null ? (
        <div className="h-20 mt-4 rounded-xl bg-white/5 animate-pulse" />
      ) : pending.length ? (
        <ul className="space-y-4 mt-4">
          {pending.map((a) => (
            <DraftCard key={a.id} action={a} onDone={(s) => done(a, s)} />
          ))}
        </ul>
      ) : (
        <p className="text-sm text-on-surface-variant mt-2">
          {role !== "talent"
            ? "Nothing yet. Connect your AI below and ask it for a draft; it will appear here."
            : "Nothing yet. Connect your AI or turn on auto-apply below, and drafts will appear here."}
        </p>
      )}

      {recent.length > 0 && (
        <details className="mt-5 border-t border-white/5 pt-4">
          <summary className="text-sm font-semibold text-on-surface-variant cursor-pointer hover:text-white">Recent decisions</summary>
          <ul className="mt-3 space-y-2">
            {recent.map((a) => (
              <li key={a.id} className="flex items-start justify-between gap-3 text-sm">
                <span className="text-white min-w-0 break-words">{a.summary}</span>
                {a.status === "approved" ? (
                  <Link href={RESULT_LINK[a.kind]} className="shrink-0 font-semibold text-white underline underline-offset-4">
                    {a.result && "auto" in a.result ? "Sent automatically" : ACTION_LABELS[a.kind].done}
                  </Link>
                ) : (
                  <span className="shrink-0 text-on-surface-variant">Discarded</span>
                )}
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
