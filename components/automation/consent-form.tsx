"use client";

import { useState } from "react";

interface ConsentFormProps {
  requestId: string;
  appName: string;
  /** Where the browser goes next. The app's name is its own claim; this is not. */
  host: string;
  onThisComputer: boolean;
}

const CAN = [
  "Read your startup profile, roles, updates and applicants",
  "See investors on AlloySphere and how well they fit",
  "Save drafts: updates, roles, replies to applicants, investor pitches",
];
const CANNOT = ["Publish, send, hire or pitch without your approval on AlloySphere", "Read your messages, or change your account, documents or billing"];

export function ConsentForm({ requestId, appName, host, onThisComputer }: ConsentFormProps) {
  const [busy, setBusy] = useState<"allow" | "deny" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const answer = async (decision: "allow" | "deny") => {
    setBusy(decision);
    setError(null);
    try {
      const res = await fetch("/api/oauth/consent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ request: requestId, decision }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.redirect) throw new Error(json?.error ?? "Something went wrong. Please try again.");
      window.location.assign(json.redirect);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
      setBusy(null);
    }
  };

  return (
    <div className="max-w-lg mx-auto mt-4 sm:mt-10 glass-panel rounded-2xl border border-white/10 p-6 sm:p-8">
      <h1 className="text-xl font-bold text-white break-words">Connect {appName} to AlloySphere?</h1>
      <p className="text-sm text-on-surface-variant mt-2">
        You will be sent to <strong className="text-white break-all">{host}</strong>
        {onThisComputer ? ", an app on this computer." : "."}
      </p>

      <h2 className="text-sm font-semibold text-white mt-6 mb-2">It can</h2>
      <ul className="space-y-2 text-sm text-on-surface-variant">
        {CAN.map((t) => (
          <li key={t} className="flex gap-2">
            <span className="material-symbols-outlined text-[18px] text-emerald-400 shrink-0" aria-hidden="true">check</span>
            {t}
          </li>
        ))}
      </ul>
      <h2 className="text-sm font-semibold text-white mt-5 mb-2">It can&apos;t</h2>
      <ul className="space-y-2 text-sm text-on-surface-variant">
        {CANNOT.map((t) => (
          <li key={t} className="flex gap-2">
            <span className="material-symbols-outlined text-[18px] text-red-400 shrink-0" aria-hidden="true">close</span>
            {t}
          </li>
        ))}
      </ul>

      <p className="text-xs text-on-surface-variant mt-6">
        {onThisComputer
          ? "Only allow this if you just started connecting from Claude Code, Codex, Grok or another app on this computer."
          : `Only allow this if you started connecting from ${appName} yourself and the address above is right.`}{" "}
        You can disconnect any time on the Connect your AI page.
      </p>
      {error && (
        <p role="alert" className="mt-4 rounded-xl border border-red-400/20 bg-red-500/5 p-3 text-sm text-red-200">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-3 mt-6">
        <button
          type="button"
          onClick={() => answer("deny")}
          disabled={busy !== null}
          className="px-5 py-2.5 rounded-xl border border-white/10 bg-white/5 text-sm font-semibold text-white hover:bg-white/10 disabled:opacity-50"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={() => answer("allow")}
          disabled={busy !== null}
          className="px-5 py-2.5 rounded-xl bg-primary text-on-primary text-sm font-semibold hover:bg-primary/90 disabled:opacity-50"
        >
          {busy === "allow" ? "Connecting…" : "Allow"}
        </button>
      </div>
    </div>
  );
}
