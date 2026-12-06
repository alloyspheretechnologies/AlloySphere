"use client";

import Link from "next/link";
import { toast } from "@/components/shared/toast";
import { AiText, aiTextToPlain } from "./ai-text";
import type { AiAssistError } from "./use-ai-assist";

export function AiLoading({ label = "Thinking…" }: { label?: string }) {
  return (
    <div className="space-y-2" role="status" aria-live="polite">
      <div className="flex items-center gap-2 text-xs text-on-surface-variant">
        <span className="material-symbols-outlined text-[16px] animate-spin" aria-hidden="true">
          progress_activity
        </span>
        {label}
      </div>
      <div className="h-3 w-11/12 rounded bg-white/5 animate-pulse" />
      <div className="h-3 w-9/12 rounded bg-white/5 animate-pulse" />
      <div className="h-3 w-10/12 rounded bg-white/5 animate-pulse" />
    </div>
  );
}

export function AiErrorNote({ error }: { error: AiAssistError }) {
  return (
    <div role="alert" className="rounded-xl border border-red-400/20 bg-red-500/5 p-3 text-sm text-red-200">
      {error.message}
      {error.code === "upgrade_required" && (
        <>
          {" "}
          <Link href="/pricing" className="font-semibold underline text-white">
            See Founder Pro
          </Link>
        </>
      )}
    </div>
  );
}

interface AiResultProps {
  text: string;
  onRegenerate?: () => void;
  onUse?: (plain: string) => void;
  useLabel?: string;
  onClose?: () => void;
  loading?: boolean;
}

/** Assistant output with copy / use / regenerate actions. */
export function AiResult({ text, onRegenerate, onUse, useLabel = "Use this", onClose, loading }: AiResultProps) {
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(aiTextToPlain(text));
      toast.success("Copied to clipboard.");
    } catch {
      toast.error("Could not copy. Select the text and copy it instead.");
    }
  };

  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4 space-y-3">
      <AiText text={text} />
      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/5">
        {onUse && (
          <button
            type="button"
            onClick={() => onUse(aiTextToPlain(text))}
            className="px-3 py-1.5 rounded-lg bg-primary text-on-primary text-xs font-semibold hover:bg-primary/90"
          >
            {useLabel}
          </button>
        )}
        <button
          type="button"
          onClick={copy}
          className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-xs text-white hover:bg-white/10"
        >
          Copy
        </button>
        {onRegenerate && (
          <button
            type="button"
            onClick={onRegenerate}
            disabled={loading}
            className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-xs text-white hover:bg-white/10 disabled:opacity-50"
          >
            Try again
          </button>
        )}
        {onClose && (
          <button type="button" onClick={onClose} className="ml-auto text-xs text-on-surface-variant hover:text-white">
            Dismiss
          </button>
        )}
      </div>
      <p className="text-[11px] text-on-surface-variant/70">AI drafts can be wrong. Check facts before you use them.</p>
    </div>
  );
}
