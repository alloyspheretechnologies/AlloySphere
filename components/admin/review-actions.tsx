"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "@/components/shared/toast";

type Kind = "cohort" | "verification" | "report";

const OPTIONS: Record<Kind, { status: string; label: string; tone: string }[]> = {
  cohort: [
    { status: "accepted", label: "Accept", tone: "bg-graphite text-cloud" },
    { status: "waitlisted", label: "Waitlist", tone: "bg-yellow-500/15 text-yellow-300" },
    { status: "declined", label: "Decline", tone: "bg-red-500/15 text-red-300" },
  ],
  report: [{ status: "handled", label: "Mark as handled", tone: "bg-graphite text-cloud" }],
  verification: [
    { status: "verified", label: "Verify", tone: "bg-graphite text-cloud" },
    { status: "rejected", label: "Reject", tone: "bg-red-500/15 text-red-300" },
  ],
};

/** Decision buttons for one cohort application or verification request. */
export function ReviewActions({ kind, id, hasDpiit = false }: { kind: Kind; id: string; hasDpiit?: boolean }) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [dpiit, setDpiit] = useState(hasDpiit);
  const [busy, setBusy] = useState<string | null>(null);

  const decide = async (status: string) => {
    if (busy) return;
    setBusy(status);
    try {
      const res = await fetch("/api/admin/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, id, status, note: note.trim() || undefined, dpiitVerified: kind === "verification" ? dpiit : undefined }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        toast.error(body.error || "Could not save the decision.");
        return;
      }
      toast.success(kind === "report" ? "Marked as handled." : "Saved. The founder has been notified.");
      router.refresh();
    } catch {
      toast.error("Network error. Try again.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="flex flex-col gap-2 min-w-[220px]">
      {kind !== "report" && <input
        value={note}
        onChange={(e) => setNote(e.target.value)}
        maxLength={600}
        placeholder="Note to the founder (optional)"
        aria-label="Note to the founder"
        className="w-full bg-surface-container-high border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:border-white/40 focus:outline-none"
      />}
      {kind === "verification" && hasDpiit && (
        <label className="flex items-center gap-2 text-xs text-on-surface-variant">
          <input type="checkbox" checked={dpiit} onChange={(e) => setDpiit(e.target.checked)} />
          DPIIT number checked on the Startup India site
        </label>
      )}
      <div className="flex gap-2 flex-wrap">
        {OPTIONS[kind].map((o) => (
          <button
            key={o.status}
            type="button"
            disabled={!!busy}
            onClick={() => decide(o.status)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${o.tone} disabled:opacity-50`}
          >
            {busy === o.status ? "Saving…" : o.label}
          </button>
        ))}
      </div>
    </div>
  );
}
