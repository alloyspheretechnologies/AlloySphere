import Link from "next/link";
import { OptimizedImage } from "@/components/shared/optimized-image";
import type { PublicOpportunity, PublicStartup } from "@/lib/seo/public-data";
import { compensationSummary } from "@/lib/talent/compensation";

interface LiveNetworkProps {
  startups: PublicStartup[];
  opportunities: PublicOpportunity[];
}

function label(s: string | null | undefined): string | null {
  if (!s) return null;
  if (/^mvp$/i.test(s)) return "MVP";
  const text = s.replace(/_/g, " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * Real startups and open roles from the live database. No invented people, and
 * no totals: while the network is small, the work itself says more than a count.
 */
export function LiveNetwork({ startups, opportunities }: LiveNetworkProps) {
  const roles = opportunities.slice(0, 5);
  const shown = startups.slice(0, 3);

  return (
    <section id="network" aria-labelledby="network-heading" className="mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:px-12 lg:py-28">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <h2 id="network-heading" className="display max-w-[13ch] text-[clamp(2.3rem,5.6vw,4.8rem)]">
          On AlloySphere right now
        </h2>
        <p className="max-w-md text-lg leading-relaxed text-on-surface-variant">
          We&apos;re early, and we&apos;d rather show it than hide it. Every startup and role here is real.
        </p>
      </div>

      {shown.length === 0 ? (
        <p className="mt-10 text-lg">
          <Link href="/discover" className="font-semibold underline underline-offset-4">
            Browse startups
          </Link>{" "}
          or{" "}
          <Link href="/role-selection" className="font-semibold underline underline-offset-4">
            add yours free
          </Link>
          .
        </p>
      ) : (
        <div className="mt-12 grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] lg:gap-16">
          <div>
            <h3 className="border-b-2 border-white pb-3 text-xl font-bold">Startups</h3>
            <ul>
              {shown.map((s) => {
                const meta = [label(s.stage) && `${label(s.stage)} stage`, label(s.industry)].filter(Boolean).join(", ");
                return (
                  <li key={s.id} className="border-b border-white/20">
                    <Link href={`/startup/${s.slug}`} className="group block py-5">
                      <span className="flex items-center gap-3">
                        {s.logo_url ? (
                          <OptimizedImage src={s.logo_url} alt="" width={48} height={48} className="h-12 w-12 rounded-lg object-cover" />
                        ) : (
                          <span
                            aria-hidden="true"
                            className="flex h-12 w-12 items-center justify-center rounded-lg bg-graphite text-xl font-bold text-cloud"
                          >
                            {s.name.charAt(0).toUpperCase()}
                          </span>
                        )}
                        <span className="min-w-0">
                          <span className="block truncate text-lg font-semibold group-hover:underline">{s.name}</span>
                          {meta && <span className="block truncate text-sm text-on-surface-variant">{meta}</span>}
                        </span>
                      </span>
                      {s.description && (
                        <span className="mt-3 line-clamp-3 text-[15px] leading-relaxed text-on-surface-variant">{s.description}</span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
            <Link href="/role-selection" className="mt-4 inline-flex min-h-11 items-center font-semibold underline underline-offset-4">
              Add your startup
            </Link>
          </div>

          <div>
            <h3 className="border-b-2 border-white pb-3 text-xl font-bold">Open roles</h3>
            {roles.length > 0 ? (
              <ul>
                {roles.map((o) => {
                  const pay = compensationSummary(o).label;
                  return (
                    <li key={o.id} className="border-b border-white/20">
                      <Link
                        href={`/opportunities/${o.id}`}
                        className="group grid gap-1 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:gap-6"
                      >
                        <span className="min-w-0">
                          <span className="block text-xl font-semibold group-hover:underline">{o.title}</span>
                          <span className="block text-sm text-on-surface-variant">
                            {[o.startup_name, label(o.commitment), o.location].filter(Boolean).join(", ")}
                          </span>
                        </span>
                        <span className="text-sm text-on-surface-variant sm:text-right">{pay}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="mt-3 text-on-surface-variant">No open roles today. New ones appear here as startups post them.</p>
            )}
            <Link href="/opportunities" className="mt-4 inline-flex min-h-11 items-center font-semibold underline underline-offset-4">
              See all open roles
            </Link>
          </div>
        </div>
      )}
    </section>
  );
}
