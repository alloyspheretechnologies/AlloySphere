"use client";

import { useEffect, useState } from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { mergeBadgeRows, type StartupBadges } from "@/lib/trust/badges";

/** Loads trust badges for the given startups in the browser. */
export function useStartupBadges(ids: (string | null | undefined)[]): Record<string, StartupBadges> {
  const [badges, setBadges] = useState<Record<string, StartupBadges>>({});
  const key = Array.from(new Set(ids.filter(Boolean) as string[])).sort().join(",");

  useEffect(() => {
    if (!key) return;
    let cancelled = false;
    const list = key.split(",").slice(0, 100);
    const supabase = getSupabaseBrowserClient();
    Promise.all([
      supabase.rpc("startup_badges", { p_startup_ids: list }),
      supabase.rpc("startup_reply_stats", { p_startup_ids: list }),
    ])
      .then(([b, r]) => {
        if (!cancelled) setBadges(mergeBadgeRows((b.data as any[]) ?? [], (r.data as any[]) ?? []));
      })
      .catch(() => {
        /* No badges before migration 00042: nothing to show. */
      });
    return () => {
      cancelled = true;
    };
  }, [key]);

  return badges;
}
