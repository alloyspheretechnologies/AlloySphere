"use client";

import { useId, useState } from "react";
import { COMPANY } from "@/lib/company";
import { MAX_REPORT_DETAILS, REPORT_REASONS, type ReportKind } from "@/lib/reports/reasons";
import { useAuthStore } from "@/lib/store/useAuthStore";
import { Modal } from "./modal";
import { toast } from "./toast";

const email = COMPANY.grievanceOfficer.email;

/** Opens a short form that reaches the Grievance Officer. Visitors without an account get the email address. */
export function ReportButton({ kind, id, what, className }: { kind: ReportKind; id: string; what: string; className: string }) {
  const signedIn = useAuthStore((s) => s.isAuthenticated);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const field = useId();

  if (!signedIn) {
    return (
      <a href={`mailto:${email}?subject=${encodeURIComponent(`Report ${what} (${kind} ${id})`)}`} className={className}>
        Report
      </a>
    );
  }

  const close = () => {
    setOpen(false);
    setError(null);
  };

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sending) return;
    if (!reason) return setError("Choose what is wrong.");
    if (reason === "other" && !details.trim()) return setError("Tell us what is wrong.");
    setSending(true);
    setError(null);
    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, id, reason, details: details.trim() || undefined }),
      });
      const result = await res.json().catch(() => ({}));
      if (!res.ok) return setError(result.error || "Your report wasn't sent. Please try again.");
      if (!result.alerted) return setError(`Your report is saved, but we couldn't alert the team. Please also email ${email}.`);
      toast.success("Report received. We'll look at it and reply by email.");
      close();
      setReason("");
      setDetails("");
    } catch {
      setError("Your report wasn't sent. Check your connection and try again.");
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label={`Report ${what}`} className={className}>
        Report
      </button>
      <Modal open={open} onClose={close} title={`Report ${what}`}>
        <form onSubmit={send} className="space-y-5 text-left">
          <fieldset className="space-y-1">
            <legend className="mb-2 text-sm font-medium text-white">What is wrong?</legend>
            {REPORT_REASONS.map((r) => (
              <label key={r.value} className="flex min-h-11 cursor-pointer items-center gap-3 text-sm text-white">
                <input type="radio" name={`${field}-reason`} value={r.value} checked={reason === r.value} onChange={() => setReason(r.value)} className="h-5 w-5 shrink-0 accent-current" />
                {r.label}
              </label>
            ))}
          </fieldset>
          <div className="space-y-2">
            <label htmlFor={`${field}-details`} className="text-sm font-medium text-white">
              Details {reason === "other" ? "" : "(optional)"}
            </label>
            <textarea id={`${field}-details`} value={details} onChange={(e) => setDetails(e.target.value)} maxLength={MAX_REPORT_DETAILS}
              className="min-h-[90px] w-full resize-none rounded-xl border border-white/10 bg-surface-container-high p-3 text-base text-white focus:border-white/40 focus:outline-none" />
          </div>
          <p className="text-sm text-on-surface-variant">
            The person won&apos;t be told who reported them. You can also write to{" "}
            <a href={`mailto:${email}`} className="break-all underline">{email}</a>.
          </p>
          {error && <p role="alert" className="text-sm font-medium text-red-400">{error}</p>}
          <div className="flex justify-end gap-3">
            <button type="button" onClick={close} className="min-h-11 px-4 text-sm font-semibold text-on-surface-variant hover:text-white">Cancel</button>
            <button type="submit" disabled={sending} className="min-h-11 rounded-xl bg-primary px-6 text-sm font-semibold text-on-primary disabled:opacity-50">
              {sending ? "Sending..." : "Send report"}
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}
