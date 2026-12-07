import type { Metadata } from "next";
import Link from "next/link";
import { compensationSummary } from "@/lib/talent/compensation";
import Image from "next/image";
import { notFound } from "next/navigation";
import { createPageMetadata, NOINDEX_ROBOTS } from "@/lib/seo/config";
import { getPublicOpportunityById, getStartupBadges } from "@/lib/seo/public-data";
import { StartupBadgeRow } from "@/components/trust/startup-badges";
import { ShareButtons } from "@/components/share/share-buttons";
import { absoluteUrl } from "@/lib/share";
import { buildJobPostingSchema, buildWebPageSchema } from "@/lib/seo/jsonld";
import { JsonLd } from "@/components/seo/json-ld";
import { Breadcrumbs } from "@/components/seo/breadcrumbs";

export const revalidate = 300;

// No pages are built ahead of time; each opportunity page is rendered on its
// first visit and then served from cache for `revalidate` seconds.
export async function generateStaticParams() {
  return [];
}

interface OpportunityDetailProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({
  params,
}: OpportunityDetailProps): Promise<Metadata> {
  const { id } = await params;
  const opp = await getPublicOpportunityById(id);

  if (!opp) {
    return {
      title: "Opportunity Not Found",
      robots: NOINDEX_ROBOTS,
    };
  }

  const commitmentLabel = opp.commitment?.replace("_", " ") || "Role";
  return createPageMetadata({
    title: `${opp.title} at ${opp.startup_name}`,
    description:
      opp.description?.trim().slice(0, 160) ||
      `Apply for ${opp.title} (${commitmentLabel}, ${opp.location}) at ${opp.startup_name} on AlloySphere.`,
    path: `/opportunities/${opp.id}`,
    images: opp.startup_logo ? [opp.startup_logo] : undefined,
    keywords: [
      opp.title,
      opp.startup_name,
      ...(opp.required_skills || []),
      "startup job",
    ],
  });
}

export default async function OpportunityDetailPage({
  params,
}: OpportunityDetailProps) {
  const { id } = await params;
  const opp = await getPublicOpportunityById(id);

  if (!opp) {
    notFound();
  }

  const comp = compensationSummary(opp);
  const badges = (await getStartupBadges([opp.startup_id]))[opp.startup_id];

  return (
    <div className="w-full max-w-[960px] mx-auto animate-in fade-in">
      <JsonLd data={buildJobPostingSchema(opp)} />
      <JsonLd
        data={buildWebPageSchema({
          title: `${opp.title} at ${opp.startup_name}`,
          description:
            opp.description ||
            `${opp.title} opportunity at ${opp.startup_name}.`,
          path: `/opportunities/${opp.id}`,
        })}
      />

      <Breadcrumbs
        items={[
          { name: "Home", path: "/" },
          { name: "Opportunities", path: "/opportunities" },
          { name: opp.title, path: `/opportunities/${opp.id}` },
        ]}
      />

      <article className="glass-panel p-6 sm:p-8 rounded-2xl border border-white/10 space-y-6">
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-6">
          <div className="flex items-center gap-4">
            {opp.startup_logo ? (
              <Image
                src={opp.startup_logo}
                alt={`${opp.startup_name} logo`}
                width={56}
                height={56}
                priority
                className="w-14 h-14 rounded-xl object-cover border border-white/10"
              />
            ) : (
              <div className="w-14 h-14 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-2xl font-bold text-white">
                {opp.startup_name.charAt(0)}
              </div>
            )}
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-white">
                {opp.title}
              </h1>
              <p className="text-sm text-on-surface-variant mt-1">
                <Link
                  href={`/startup/${opp.startup_slug}`}
                  className="text-white hover:underline font-medium"
                >
                  {opp.startup_name}
                </Link>{" "}
                &bull; {opp.location} &bull;{" "}
                <span className="capitalize">
                  {opp.commitment?.replace("_", " ")}
                </span>
              </p>
              <StartupBadgeRow badges={badges} className="mt-2" />
            </div>
          </div>

          <Link
            href={`/jobs?apply=${opp.id}`}
            className="px-6 py-2.5 bg-primary text-on-primary rounded-xl text-sm font-semibold hover:bg-primary/90 transition-colors text-center shrink-0"
          >
            Apply for this role
          </Link>
        </header>

        <ShareButtons
          url={absoluteUrl(`/opportunities/${opp.id}`)}
          text={`${opp.startup_name} is hiring: ${opp.title} (${comp.label})`}
          subject={`${opp.title} at ${opp.startup_name}`}
          label="Share this role"
        />

        <section aria-labelledby="role-overview">
          <h2 id="role-overview" className="text-lg font-bold text-white mb-3">
            Role Overview
          </h2>
          <p className="text-sm sm:text-base text-on-surface-variant leading-relaxed whitespace-pre-wrap">
            {opp.description ||
              `${opp.startup_name} is seeking a ${opp.title} to join their team. Sign in on AlloySphere to review full expectations and apply directly.`}
          </p>
        </section>

        <section
          aria-labelledby="role-details"
          className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2"
        >
          <h2 id="role-details" className="sr-only">
            Role details
          </h2>
          {[
            { label: "Commitment", value: opp.commitment?.replace("_", " ") || "Open", capitalize: true },
            { label: "Location", value: opp.location },
            { label: "Pay", value: comp.pay || (opp.commitment === "equity_only" ? "Equity only" : "Not listed yet") },
            { label: "Equity", value: comp.equity?.replace(/\s*equity$/i, "") || "None listed" },
          ].map((d) => (
            <div key={d.label} className="p-4 rounded-xl bg-white/[0.02] border border-white/5">
              <div className="text-xs text-on-surface-variant uppercase tracking-wider">{d.label}</div>
              <div className={`text-sm font-semibold text-white mt-1 ${d.capitalize ? "capitalize" : ""}`}>{d.value}</div>
            </div>
          ))}
        </section>
        {!comp.pay && (
          <p className="text-xs text-on-surface-variant -mt-2">
            {opp.startup_name} hasn&apos;t listed pay for this role yet. It&apos;s fair to ask about pay before an interview.
          </p>
        )}
        {opp.experience_level && (
          <p className="text-sm text-on-surface-variant">
            <span className="text-white font-medium">Experience:</span> {opp.experience_level}
          </p>
        )}

        {opp.required_skills && opp.required_skills.length > 0 && (
          <section aria-labelledby="skills-heading">
            <h2 id="skills-heading" className="text-lg font-bold text-white mb-3">
              Required Skills
            </h2>
            <div className="flex flex-wrap gap-2">
              {opp.required_skills.map((skill) => (
                <span
                  key={skill}
                  className="px-3 py-1 bg-white/5 border border-white/10 rounded-lg text-xs text-on-surface"
                >
                  {skill}
                </span>
              ))}
            </div>
          </section>
        )}

        <footer className="pt-6 border-t border-white/10 flex flex-wrap items-center justify-between gap-4">
          <Link
            href={`/startup/${opp.startup_slug}`}
            className="text-sm text-white hover:underline"
          >
            Explore {opp.startup_name} Profile &rarr;
          </Link>
          <Link
            href="/opportunities"
            className="text-sm text-on-surface-variant hover:text-white"
          >
            Browse All Opportunities
          </Link>
        </footer>
      </article>
    </div>
  );
}
