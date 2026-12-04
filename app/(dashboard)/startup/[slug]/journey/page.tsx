import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createPageMetadata, NOINDEX_ROBOTS } from "@/lib/seo/config";
import {
  getPublicStartupBySlug,
  getPublicStartupDetails,
} from "@/lib/seo/public-data";
import { buildWebPageSchema } from "@/lib/seo/jsonld";
import { JsonLd } from "@/components/seo/json-ld";
import { Breadcrumbs } from "@/components/seo/breadcrumbs";

export const revalidate = 300;

interface JourneyPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: JourneyPageProps): Promise<Metadata> {
  const { slug } = await params;
  const startup = await getPublicStartupBySlug(slug);

  if (!startup) {
    return {
      title: "Startup Journey",
      robots: NOINDEX_ROBOTS,
    };
  }

  return createPageMetadata({
    title: `${startup.name} Journey & Milestones`,
    description: `Follow ${startup.name}'s public startup journey, product milestones, and ecosystem updates on AlloySphere.`,
    path: `/startup/${startup.slug}/journey`,
    images: startup.logo_url ? [startup.logo_url] : undefined,
  });
}

export default async function StartupJourneyPage({
  params,
}: JourneyPageProps) {
  const { slug } = await params;
  const startup = await getPublicStartupBySlug(slug);

  if (!startup) {
    notFound();
  }

  const details = await getPublicStartupDetails(startup.id);

  return (
    <div className="w-full max-w-[1000px] mx-auto animate-in fade-in pb-12">
      <JsonLd
        data={buildWebPageSchema({
          title: `${startup.name} Journey & Milestones`,
          description: `Public milestone and update timeline for ${startup.name}.`,
          path: `/startup/${startup.slug}/journey`,
        })}
      />

      <Breadcrumbs
        items={[
          { name: "Home", path: "/" },
          { name: "Discover", path: "/discover" },
          { name: startup.name, path: `/startup/${startup.slug}` },
          { name: "Journey", path: `/startup/${startup.slug}/journey` },
        ]}
      />

      <header className="glass-panel p-6 sm:p-8 rounded-2xl border border-white/10 mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs uppercase tracking-wider text-on-surface-variant font-semibold">
            Startup Journey
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold text-white mt-1">
            {startup.name} Milestones &amp; Updates
          </h1>
          <p className="text-sm text-on-surface-variant mt-2">
            {startup.industry || "Technology"} &bull;{" "}
            <span className="capitalize">
              {startup.stage?.replace("_", " ")}
            </span>{" "}
            stage
          </p>
        </div>
        <Link
          href={`/startup/${startup.slug}`}
          className="px-4 py-2 bg-primary text-on-primary rounded-xl text-sm font-semibold hover:bg-primary/90 transition-colors shrink-0 text-center"
        >
          View Startup Profile
        </Link>
      </header>

      <section aria-labelledby="journey-timeline-heading" className="space-y-4">
        <h2
          id="journey-timeline-heading"
          className="text-lg font-bold text-white mb-2"
        >
          Published Updates
        </h2>

        {details.updates.length > 0 ? (
          <ol className="space-y-4 list-none p-0 m-0">
            {details.updates.map((upd) => (
              <li
                key={upd.id}
                className="glass-panel p-6 rounded-2xl border border-white/10"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-white/5 border border-white/10 text-[10px] uppercase tracking-wider font-semibold text-white">
                    {upd.update_type || "update"}
                  </span>
                  <time
                    dateTime={upd.created_at}
                    className="text-xs text-on-surface-variant"
                  >
                    {new Date(upd.created_at).toLocaleDateString("en-US", {
                      year: "numeric",
                      month: "short",
                      day: "numeric",
                    })}
                  </time>
                </div>
                <h3 className="text-base font-bold text-white mb-2">
                  {upd.title}
                </h3>
                {upd.content && (
                  <p className="text-sm text-on-surface-variant leading-relaxed">
                    {upd.content}
                  </p>
                )}
              </li>
            ))}
          </ol>
        ) : (
          <div className="glass-panel p-8 rounded-2xl border border-white/10 text-center">
            <h3 className="text-base font-bold text-white mb-2">
              {startup.name} Founded &amp; Active on AlloySphere
            </h3>
            <p className="text-sm text-on-surface-variant max-w-lg mx-auto mb-6">
              {startup.description ||
                `${startup.name} is actively building in the ${startup.industry || "startup"} space. Check back for milestone logs or explore open team roles.`}
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <Link
                href={`/startup/${startup.slug}`}
                className="px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-sm text-white hover:bg-white/10"
              >
                Startup Overview
              </Link>
              <Link
                href="/opportunities"
                className="px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-sm text-white hover:bg-white/10"
              >
                Open Opportunities
              </Link>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
