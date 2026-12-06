"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

interface Usage {
  limited: boolean;
  used: number;
  limit: number;
}

/**
 * Shows "N of 10 free AI assists left this month" to free founders once
 * free-plan limits are switched on. Renders nothing otherwise.
 */
export function AiUsageNote({ className = "" }: { className?: string }) {
  const [usage, setUsage] = useState<Usage | null>(null);

  useEffect(() => {
    let cancelled = false;
    const load = () =>
      fetch("/api/ai/assist", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((u: Usage | null) => {
          if (!cancelled) setUsage(u);
        })
        .catch(() => {});
    load();
    window.addEventListener("ai-assist-used", load);
    return () => {
      cancelled = true;
      window.removeEventListener("ai-assist-used", load);
    };
  }, []);

  if (!usage?.limited) return null;
  const left = Math.max(0, usage.limit - usage.used);
  return (
    <p className={`text-xs text-on-surface-variant ${className}`}>
      {left} of {usage.limit} free AI assists left this month.{" "}
      <Link href="/pricing" className="underline hover:text-white">
        Go unlimited
      </Link>
    </p>
  );
}
