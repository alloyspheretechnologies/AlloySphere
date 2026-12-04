"use client";

import { useState } from "react";
import { toast } from "@/components/shared/toast";

type Audience = "all" | "founder" | "investor" | "talent";

/**
 * Compose and send a product update email. Always send a test to yourself
 * first; the real send goes only to people with product updates switched on.
 */
export function ProductUpdateComposer() {
  const [subject, setSubject] = useState("");
  const [heading, setHeading] = useState("");
  const [body, setBody] = useState("");
  const [ctaLabel, setCtaLabel] = useState("");
  const [ctaPath, setCtaPath] = useState("");
  const [audience, setAudience] = useState<Audience>("all");
  const [busy, setBusy] = useState<"test" | "send" | null>(null);
  const [tested, setTested] = useState(false);

  const submit = async (mode: "test" | "send") => {
    if (busy) return;
    if (mode === "send" && !window.confirm(`Send "${subject}" to ${audience === "all" ? "all opted-in users" : `opted-in ${audience}s`}?`)) {
      return;
    }
    setBusy(mode);
    try {
      const res = await fetch("/api/admin/email/broadcast", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ subject, heading, body, ctaLabel, ctaPath, audience, mode }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(json.error || "Sending failed.");
        return;
      }
      if (mode === "test") {
        setTested(true);
        toast.success(`Test sent to ${json.to}.`);
      } else {
        toast.success(
          `Sent to ${json.sent} of ${json.audience}.` +
            (json.alreadySent ? ` ${json.alreadySent} already had it.` : "") +
            (json.failed ? ` ${json.failed} failed.` : ""),
        );
      }
    } catch {
      toast.error("Network error. Please retry.");
    } finally {
      setBusy(null);
    }
  };

  const input = "w-full bg-white/[0.03] border border-white/10 rounded-xl px-3 py-2 text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-white/30";
  const ready = subject.trim().length >= 3 && heading.trim().length >= 3 && body.trim().length >= 10;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <input className={input} placeholder="Email subject" value={subject} maxLength={150} onChange={(e) => { setSubject(e.target.value); setTested(false); }} />
        <input className={input} placeholder="Heading inside the email" value={heading} maxLength={150} onChange={(e) => { setHeading(e.target.value); setTested(false); }} />
      </div>
      <textarea
        className={`${input} min-h-[140px]`}
        placeholder="What's new? Leave a blank line between paragraphs."
        value={body}
        maxLength={5000}
        onChange={(e) => { setBody(e.target.value); setTested(false); }}
      />
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <input className={input} placeholder="Button text (optional)" value={ctaLabel} maxLength={40} onChange={(e) => setCtaLabel(e.target.value)} />
        <input className={input} placeholder="Button link, e.g. /jobs" value={ctaPath} maxLength={300} onChange={(e) => setCtaPath(e.target.value)} />
        <select className={input} value={audience} onChange={(e) => setAudience(e.target.value as Audience)} aria-label="Audience">
          <option value="all">Everyone</option>
          <option value="founder">Founders</option>
          <option value="investor">Investors</option>
          <option value="talent">Talent</option>
        </select>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={!ready || busy !== null}
          onClick={() => submit("test")}
          className="px-4 py-2 rounded-xl text-sm font-semibold border border-white/15 text-white hover:bg-white/5 disabled:opacity-40"
        >
          {busy === "test" ? "Sending test..." : "Send test to me"}
        </button>
        <button
          type="button"
          disabled={!ready || !tested || busy !== null}
          onClick={() => submit("send")}
          className="px-4 py-2 rounded-xl text-sm font-semibold bg-primary text-on-primary hover:bg-primary/90 disabled:opacity-40"
        >
          {busy === "send" ? "Sending..." : "Send to users"}
        </button>
        <span className="text-xs text-on-surface-variant">
          {tested ? "Test sent. Check your inbox, then send." : "Send a test first."} Only people with product updates on receive it.
        </span>
      </div>
    </div>
  );
}
