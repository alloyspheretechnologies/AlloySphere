"use client";

import { useState } from "react";
import { AiErrorNote, AiLoading, AiResult } from "./ai-result";
import { useAiAssist, type AiAssistRequest } from "./use-ai-assist";

interface AiDraftButtonProps {
  /** Builds the request when clicked, from the form's current values. Return null to block (e.g. a required field is empty). */
  getRequest: () => AiAssistRequest | null;
  /** Receives the plain-text draft when the person chooses to use it. */
  onUse: (text: string) => void;
  label?: string;
  useLabel?: string;
  /** Shown when getRequest returns null. */
  missingHint?: string;
}

/**
 * Small "Draft with AI" control for a form field. Shows the draft under the
 * button; nothing is written into the form until the person picks "Use this".
 */
export function AiDraftButton({
  getRequest,
  onUse,
  label = "Draft with AI",
  useLabel = "Use this",
  missingHint,
}: AiDraftButtonProps) {
  const { text, error, loading, run, reset } = useAiAssist();
  const [hint, setHint] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  const start = () => {
    const req = getRequest();
    if (!req) {
      setHint(missingHint ?? "Fill in the form first.");
      return;
    }
    setHint(null);
    setOpen(true);
    void run(req);
  };

  const close = () => {
    reset();
    setOpen(false);
  };

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={start}
        disabled={loading}
        className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-xs font-semibold text-white hover:bg-white/10 disabled:opacity-60"
      >
        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
          auto_awesome
        </span>
        {loading ? "Drafting…" : label}
      </button>
      {hint && <p className="text-xs text-on-surface-variant">{hint}</p>}
      {open && (
        <>
          {loading && !text && <AiLoading label="Drafting…" />}
          {error && <AiErrorNote error={error} />}
          {text && (
            <AiResult
              text={text}
              loading={loading}
              useLabel={useLabel}
              onUse={(plain) => {
                onUse(plain);
                close();
              }}
              onRegenerate={start}
              onClose={close}
            />
          )}
        </>
      )}
    </div>
  );
}
