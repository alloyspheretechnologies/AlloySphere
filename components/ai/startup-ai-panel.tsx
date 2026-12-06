"use client";

import { useEffect, useState } from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { AiErrorNote, AiLoading, AiResult } from "./ai-result";
import { AiUsageNote } from "./ai-usage-note";
import { useAiAssist, type AiAssistRequest } from "./use-ai-assist";

type Viewer = { role: string; isOwner: boolean } | null;

interface Tool {
  id: string;
  label: string;
  icon: string;
  description: string;
  request: AiAssistRequest;
}

function toolsFor(viewer: NonNullable<Viewer>, slug: string): Tool[] {
  if (viewer.isOwner) {
    return [
      {
        id: "readiness",
        label: "Investor-readiness review",
        icon: "fact_check",
        description: "A candid score out of 10, the gaps investors will notice, and what to fix this week.",
        request: { task: "investor_readiness", startupSlug: slug },
      },
      {
        id: "pitch",
        label: "Draft my pitch",
        icon: "campaign",
        description: "A one-liner, a 60-word elevator pitch and a 150-word investor summary from your profile.",
        request: { task: "pitch_summary", startupSlug: slug },
      },
    ];
  }
  return [
    {
      id: "summary",
      label: viewer.role === "investor" ? "Summarise for my first screen" : "Summarise this startup",
      icon: "summarize",
      description:
        viewer.role === "investor"
          ? "What they do, signals so far, risks, and questions to ask the founder."
          : "What they do, what joining could look like, and questions to ask before you apply.",
      request: { task: "startup_summary", startupSlug: slug },
    },
  ];
}

/**
 * AI tools on a startup page: founders review and pitch their own startup,
 * investors and talent get a summary. Hidden for signed-out visitors and
 * profiles that have not finished onboarding.
 */
export function StartupAiPanel({ slug }: { slug: string }) {
  const [viewer, setViewer] = useState<Viewer>(null);
  const [active, setActive] = useState<Tool | null>(null);
  const { text, error, loading, run, reset } = useAiAssist();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const supabase = getSupabaseBrowserClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;
      const [{ data: profile }, { data: startup }] = await Promise.all([
        supabase.from("profiles").select("id, role, onboarding_complete").eq("user_id", user.id).maybeSingle(),
        supabase.from("startups").select("owner_id").eq("slug", slug).maybeSingle(),
      ]);
      if (cancelled || !profile?.onboarding_complete || !startup) return;
      setViewer({ role: profile.role, isOwner: startup.owner_id === profile.id });
    })().catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [slug]);

  if (!viewer) return null;
  const tools = toolsFor(viewer, slug);

  const start = (tool: Tool) => {
    reset();
    setActive(tool);
    void run(tool.request);
  };

  return (
    <section
      aria-labelledby="startup-ai-heading"
      className="glass-panel mt-6 rounded-2xl border border-white/10 p-5 md:p-6 space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 id="startup-ai-heading" className="text-lg font-bold text-white flex items-center gap-2">
            <span className="material-symbols-outlined" aria-hidden="true">
              auto_awesome
            </span>
            AI assistant
          </h2>
          <p className="text-xs text-on-surface-variant mt-1">
            Uses only what this startup has shared on AlloySphere.
          </p>
        </div>
        <AiUsageNote />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {tools.map((tool) => (
          <button
            key={tool.id}
            type="button"
            onClick={() => start(tool)}
            disabled={loading}
            aria-pressed={active?.id === tool.id}
            className={`text-left rounded-xl border p-4 transition-colors disabled:opacity-60 ${
              active?.id === tool.id ? "border-white/30 bg-white/10" : "border-white/10 bg-white/[0.03] hover:bg-white/[0.06]"
            }`}
          >
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                {tool.icon}
              </span>
              {tool.label}
            </div>
            <p className="text-xs text-on-surface-variant mt-1">{tool.description}</p>
          </button>
        ))}
      </div>

      {active && loading && <AiLoading />}
      {active && error && <AiErrorNote error={error} />}
      {active && text && !loading && (
        <AiResult
          text={text}
          onRegenerate={() => start(active)}
          onClose={() => {
            reset();
            setActive(null);
          }}
        />
      )}
    </section>
  );
}
