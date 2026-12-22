"use client";

import Link from "next/link";

interface TrendingStartup {
  id: string;
  name: string;
  slug: string;
  industry: string | null;
  stage: string;
  team_size: number;
  description: string | null;
  followers_count?: number;
}

export default function HomeTrendingStartups({ startups }: { startups: TrendingStartup[] }) {
  if (startups.length === 0) {
    return null;
  }

  return (
    <div className="glass-panel p-4 md:p-6 rounded-2xl border border-white/10">
      <div className="flex items-center justify-between mb-5">
        <h2 className="text-xl font-bold">Trending startups</h2>
        <Link href="/discover" className="inline-flex min-h-11 items-center text-sm text-on-surface-variant underline-offset-4 hover:text-white hover:underline">
          View all
        </Link>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {startups.slice(0, 6).map((s) => (
          <Link key={s.id} href={`/startup/${s.slug}`}
            className="flex items-center gap-4 p-4 bg-white/[0.02] border border-white/5 rounded-xl hover:bg-white/5 hover:border-white/10 transition-all group">
            <div className="w-11 h-11 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-lg font-bold text-white shrink-0 group-hover:border-white/20 transition-colors">
              {s.name.charAt(0)}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-bold text-white truncate group-hover:text-white/90">{s.name}</div>
              <div className="text-xs text-on-surface-variant">
                {[
                  s.industry,
                  s.stage ? <span key="stage" className="capitalize">{s.stage.replace("_", " ")}</span> : null,
                  s.team_size ? `${s.team_size} members` : null,
                ]
                  .filter(Boolean)
                  .map((part, i) => (
                    <span key={i}>
                      {i > 0 && ", "}
                      {part}
                    </span>
                  ))}
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
