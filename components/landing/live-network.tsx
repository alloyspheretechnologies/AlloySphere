import Link from "next/link";
import Image from "next/image";
import type { PublicOpportunity, PublicStartup } from "@/lib/seo/public-data";

interface LiveNetworkProps {
  startups: PublicStartup[];
  opportunities: PublicOpportunity[];
}

function label(s: string | null | undefined): string | null {
  if (!s) return null;
  if (/^mvp$/i.test(s)) return "MVP";
  return s.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * Replaces the old stock-photo "network wall". Everything here comes from the
 * live database: real startups, real role counts. No invented people.
 */
export function LiveNetwork({ startups, opportunities }: LiveNetworkProps) {
  const rolesByStartup = new Map<string, number>();
  for (const o of opportunities) rolesByStartup.set(o.startup_id, (rolesByStartup.get(o.startup_id) ?? 0) + 1);
  const shown = startups.slice(0, 6);

  return (
    <div className="max-w-6xl mx-auto px-6 pb-24">
      {/* Counts only when we have data: a failed fetch must never read as "0 startups". */}
      {startups.length > 0 && (
      <dl className="grid grid-cols-2 sm:grid-cols-3 gap-4 mb-10">
        <div className="glass-panel rounded-2xl border border-white/10 p-5 text-center">
          <dt className="text-xs uppercase tracking-wider text-on-surface-variant">Startups</dt>
          <dd className="text-3xl font-bold text-white mt-1">{startups.length}</dd>
        </div>
        <div className="glass-panel rounded-2xl border border-white/10 p-5 text-center">
          <dt className="text-xs uppercase tracking-wider text-on-surface-variant">Open roles</dt>
          <dd className="text-3xl font-bold text-white mt-1">{opportunities.length}</dd>
        </div>
        <div className="glass-panel rounded-2xl border border-white/10 p-5 text-center col-span-2 sm:col-span-1">
          <dt className="text-xs uppercase tracking-wider text-on-surface-variant">Cost to join</dt>
          <dd className="text-3xl font-bold text-primary mt-1">Free</dd>
        </div>
      </dl>
      )}

      {shown.length > 0 ? (
        <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {shown.map((s) => {
            const roles = rolesByStartup.get(s.id) ?? 0;
            const meta = [label(s.stage), label(s.industry)].filter(Boolean).join(" · ");
            return (
              <li key={s.id}>
                <Link
                  href={`/startup/${s.slug}`}
                  className="glass-panel h-full rounded-2xl border border-white/10 hover:border-white/25 transition-all p-5 flex flex-col gap-3 group"
                >
                  <div className="flex items-center gap-3">
                    {s.logo_url ? (
                      <Image
                        src={s.logo_url}
                        alt=""
                        width={44}
                        height={44}
                        className="w-11 h-11 rounded-xl object-cover border border-white/10"
                      />
                    ) : (
                      <div className="w-11 h-11 rounded-xl bg-primary/15 border border-primary/30 flex items-center justify-center text-lg font-bold text-primary">
                        {s.name.charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <h3 className="text-base font-bold text-white truncate group-hover:underline">{s.name}</h3>
                      {meta && <p className="text-xs text-on-surface-variant truncate">{meta}</p>}
                    </div>
                  </div>
                  {s.description && (
                    <p className="text-sm text-on-surface-variant leading-relaxed line-clamp-2">{s.description}</p>
                  )}
                  <p className="text-xs mt-auto text-on-surface-variant">
                    {roles > 0 ? (
                      <span className="text-primary font-semibold">
                        {roles} open {roles === 1 ? "role" : "roles"}
                      </span>
                    ) : (
                      "Not hiring right now"
                    )}
                  </p>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-center text-on-surface-variant">
          Browse the startups on AlloySphere in{" "}
          <Link href="/discover" className="text-white underline">
            Discover
          </Link>
          , or{" "}
          <Link href="/role-selection" className="text-white underline">
            add yours free
          </Link>
          .
        </p>
      )}

      {shown.length > 0 && (
      <p className="text-center text-sm text-on-surface-variant mt-8">
        We&apos;re early, and these are the real numbers, updated every few minutes.{" "}
        <Link href="/discover" className="text-white hover:underline">
          See every startup &rarr;
        </Link>
      </p>
      )}
    </div>
  );
}
