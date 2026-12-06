"use client";

import { useCallback, useRef, useState } from "react";

/** Request bodies accepted by POST /api/ai/assist (validated again on the server). */
export type AiAssistRequest =
  | { task: "pitch_summary"; startupSlug: string; notes?: string }
  | { task: "investor_readiness"; startupSlug: string }
  | {
      task: "job_description";
      title: string;
      skills?: string;
      commitment?: string;
      location?: string;
      equity?: string;
      notes?: string;
    }
  | { task: "profile_bio"; headline?: string; bio?: string; skills?: string; notes?: string }
  | { task: "application_note"; opportunityId: string; notes?: string }
  | { task: "startup_summary"; startupSlug: string };

export interface AiAssistError {
  message: string;
  /** "upgrade_required" when a free founder has used this month's assists. */
  code?: string;
  status: number;
}

/** Drops empty strings so optional fields are left out of the request. */
function clean(body: AiAssistRequest): AiAssistRequest {
  return Object.fromEntries(
    Object.entries(body).filter(([, v]) => typeof v !== "string" || v.trim() !== "")
  ) as AiAssistRequest;
}

export function useAiAssist() {
  const [text, setText] = useState<string | null>(null);
  const [error, setError] = useState<AiAssistError | null>(null);
  const [loading, setLoading] = useState(false);
  const controller = useRef<AbortController | null>(null);

  const run = useCallback(async (body: AiAssistRequest): Promise<string | null> => {
    controller.current?.abort();
    const ac = new AbortController();
    controller.current = ac;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/ai/assist", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(clean(body)),
        signal: ac.signal,
      });
      const json = (await res.json().catch(() => ({}))) as { text?: string; error?: string; code?: string };
      if (!res.ok || !json.text) {
        const message =
          json.error ||
          (res.status === 429
            ? "You are using AI a lot right now. Please wait a minute and try again."
            : "The assistant is unavailable right now. Please try again.");
        setError({ message, code: json.code, status: res.status });
        return null;
      }
      setText(json.text);
      window.dispatchEvent(new Event("ai-assist-used"));
      return json.text;
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        setError({ message: "Could not reach the assistant. Check your connection and try again.", status: 0 });
      }
      return null;
    } finally {
      if (controller.current === ac) setLoading(false);
    }
  }, []);

  const reset = useCallback(() => {
    controller.current?.abort();
    setText(null);
    setError(null);
    setLoading(false);
  }, []);

  return { text, error, loading, run, reset };
}
