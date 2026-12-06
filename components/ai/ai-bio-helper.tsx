"use client";

import { AiErrorNote, AiLoading } from "./ai-result";
import { AiText } from "./ai-text";
import { useAiAssist } from "./use-ai-assist";
import { AiUsageNote } from "./ai-usage-note";

interface AiBioHelperProps {
  headline: string;
  bio: string;
  skills: string;
  onHeadline: (value: string) => void;
  onBio: (value: string) => void;
}

/** Splits "HEADLINE: … BIO: … TIPS: …" output; falls back to treating it all as the bio. */
export function parseBioDraft(text: string): { headline: string; bio: string; tips: string } {
  const grab = (label: string, next: string[]) => {
    const re = new RegExp(`${label}:\\s*([\\s\\S]*?)(?=\\n\\s*(?:${next.join("|")}):|$)`, "i");
    return text.match(re)?.[1]?.trim() ?? "";
  };
  const headline = grab("HEADLINE", ["BIO", "TIPS"]);
  const bio = grab("BIO", ["TIPS", "HEADLINE"]);
  const tips = grab("TIPS", ["HEADLINE", "BIO"]);
  if (!headline && !bio) return { headline: "", bio: text.trim(), tips: "" };
  return { headline: headline.replace(/^["']|["']$/g, ""), bio, tips };
}

/** "Improve with AI" for the headline and bio fields in Settings. */
export function AiBioHelper({ headline, bio, skills, onHeadline, onBio }: AiBioHelperProps) {
  const { text, error, loading, run, reset } = useAiAssist();
  const draft = text ? parseBioDraft(text) : null;
  const start = () => void run({ task: "profile_bio", headline, bio, skills });

  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-white flex items-center gap-1.5">
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              auto_awesome
            </span>
            Improve my profile with AI
          </p>
          <p className="text-xs text-on-surface-variant">
            Rewrites your headline and bio from what you have typed. Nothing changes until you pick it.
          </p>
        </div>
        <button
          type="button"
          onClick={start}
          disabled={loading}
          className="px-3 py-1.5 rounded-lg bg-white/10 border border-white/10 text-xs font-semibold text-white hover:bg-white/20 disabled:opacity-60"
        >
          {loading ? "Writing…" : text ? "Try again" : "Improve"}
        </button>
      </div>
      <AiUsageNote />
      {loading && !text && <AiLoading label="Writing…" />}
      {error && <AiErrorNote error={error} />}
      {draft && (
        <div className="space-y-3">
          {draft.headline && (
            <div className="rounded-lg bg-white/[0.03] border border-white/5 p-3 space-y-2">
              <div className="text-[11px] uppercase tracking-wider text-on-surface-variant">Headline</div>
              <p className="text-sm text-white">{draft.headline}</p>
              <button
                type="button"
                onClick={() => onHeadline(draft.headline.slice(0, 200))}
                className="px-3 py-1 rounded-lg bg-primary text-on-primary text-xs font-semibold"
              >
                Use headline
              </button>
            </div>
          )}
          {draft.bio && (
            <div className="rounded-lg bg-white/[0.03] border border-white/5 p-3 space-y-2">
              <div className="text-[11px] uppercase tracking-wider text-on-surface-variant">Bio</div>
              <p className="text-sm text-white whitespace-pre-line">{draft.bio}</p>
              <button
                type="button"
                onClick={() => onBio(draft.bio)}
                className="px-3 py-1 rounded-lg bg-primary text-on-primary text-xs font-semibold"
              >
                Use bio
              </button>
            </div>
          )}
          {draft.tips && (
            <div className="space-y-1">
              <div className="text-[11px] uppercase tracking-wider text-on-surface-variant">To make it stronger</div>
              <AiText text={draft.tips} />
            </div>
          )}
          <div className="flex items-center justify-between">
            <p className="text-[11px] text-on-surface-variant/70">Remember to save your changes.</p>
            <button type="button" onClick={reset} className="text-xs text-on-surface-variant hover:text-white">
              Dismiss
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
