import { AppHeader } from "@/components/layout/app-header";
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

  const { updates } = await getPublicStartupDetails(startup.id);

  return createPageMetadata({
    title: `${startup.name} Journey & Milestones`,
    description: `Follow ${startup.name}'s public startup journey, product milestones, and ecosystem updates on AlloySphere.`,
    path: `/startup/${startup.slug}/journey`,
    images: startup.logo_url ? [startup.logo_url] : undefined,
    // Nothing to read yet: keep the empty page out of search results.
    noIndex: updates.length === 0,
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
    <div className="w-full animate-in fade-in pb-12">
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

      <AppHeader
        title={`${startup.name}'s journey`}
        lead={[startup.industry, startup.stage ? `${startup.stage === "mvp" ? "MVP" : startup.stage.replace("_", " ")} stage` : null].filter(Boolean).join(", ")}
        art="startup"
      >
        <Link
          href={`/startup/${startup.slug}`}
          className="inline-flex min-h-11 items-center rounded-lg border border-white/30 px-5 text-[15px] font-semibold text-white hover:border-white"
        >
          See the startup
        </Link>
      </AppHeader>

      <section aria-labelledby="journey-timeline-heading" className="space-y-4">
        <h2
          id="journey-timeline-heading"
          className="border-b-2 border-white pb-3 text-xl font-bold text-white"
        >
          Updates
        </h2>

        {details.updates.length > 0 ? (
          <ol className="space-y-4 list-none p-0 m-0">
            {details.updates.map((upd) => (
              <li
                key={upd.id}
                className="glass-panel p-6 rounded-2xl border border-white/10"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-white/5 border border-white/10 text-xs font-semibold text-white">
                    {(upd.update_type || "update").replace("_", " ").replace(/^./, (c: string) => c.toUpperCase())}
                  </span>
                  <time
                    dateTime={upd.created_at}
                    className="text-xs text-on-surface-variant"
                  >
                    {new Date(upd.created_at).toLocaleDateString("en-IN", {
                      timeZone: "Asia/Kolkata",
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
                  <p className="whitespace-pre-line text-sm text-on-surface-variant leading-relaxed">
                    {upd.content}
                  </p>
                )}
              </li>
            ))}
          </ol>
        ) : (
          <p className="max-w-[34rem] py-2 text-lg leading-relaxed text-on-surface-variant">
            {startup.name} hasn&apos;t posted an update yet. Until then, see{" "}
            <Link href={`/startup/${startup.slug}`} className="text-white underline underline-offset-4">
              what they are building
            </Link>
            .
          </p>
        )}
      </section>
    </div>
  );
}
