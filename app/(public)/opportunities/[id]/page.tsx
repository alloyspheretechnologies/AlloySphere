import type { Metadata } from "next";
import Link from "next/link";
import { ReportButton } from "@/components/shared/report-button";
import { ApplyLink } from "@/components/talent/apply-link";
import { compensationSummary } from "@/lib/talent/compensation";
import { OptimizedImage } from "@/components/shared/optimized-image";
import { notFound } from "next/navigation";
import { createPageMetadata, NOINDEX_ROBOTS } from "@/lib/seo/config";
import { getPublicOpportunityById, getStartupBadges } from "@/lib/seo/public-data";
import { StartupBadgeRow } from "@/components/trust/startup-badges";
import { ShareButtons } from "@/components/share/share-buttons";
import { StartYourOwn } from "@/components/share/start-your-own";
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
    <div className="w-full max-w-6xl mx-auto animate-in fade-in">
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

      <article>
        <header className="border-b-2 border-white pb-8">
          <h1 className="display max-w-[16ch] text-[clamp(2.4rem,6vw,4.6rem)]">{opp.title}</h1>
          <div className="mt-6 flex items-center gap-4">
            {opp.startup_logo ? (
              <OptimizedImage src={opp.startup_logo} alt="" width={56} height={56} priority className="h-14 w-14 rounded-xl object-cover" />
            ) : (
              <span aria-hidden="true" className="flex h-14 w-14 items-center justify-center rounded-xl bg-graphite text-2xl font-bold text-cloud">
                {opp.startup_name.charAt(0)}
              </span>
            )}
            <div className="text-lg">
              <Link href={`/startup/${opp.startup_slug}`} className="font-semibold text-white underline-offset-4 hover:underline">
                {opp.startup_name}
              </Link>
              <p className="text-on-surface-variant">{opp.location}</p>
            </div>
          </div>
          <StartupBadgeRow badges={badges} className="mt-4" />
        </header>

        <div className="grid gap-x-16 gap-y-10 pt-8 md:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="order-2 space-y-10 md:order-1">
            <section aria-labelledby="role-overview">
              <h2 id="role-overview" className="mb-3 text-2xl font-bold">
                About this role
              </h2>
              <p className="max-w-[42rem] whitespace-pre-wrap text-lg leading-relaxed">
                {opp.description ||
                  `${opp.startup_name} hasn't described this role yet. Their page shows what they are building.`}
              </p>
            </section>

            {opp.required_skills && opp.required_skills.length > 0 && (
              <section aria-labelledby="skills-heading">
                <h2 id="skills-heading" className="mb-3 text-2xl font-bold">
                  Skills they need
                </h2>
                <p className="text-lg">{opp.required_skills.join(", ")}</p>
              </section>
            )}

            <ShareButtons
              url={absoluteUrl(`/opportunities/${opp.id}`)}
              text={`${opp.startup_name} is hiring: ${opp.title} (${comp.label})`}
              subject={`${opp.title} at ${opp.startup_name}`}
              label="Share this role"
            />
          </div>

          <aside aria-labelledby="role-details" className="order-1 md:order-2">
            <h2 id="role-details" className="sr-only">
              Role details
            </h2>
            <ApplyLink roleId={opp.id} />
            <dl className="mt-6 border-t border-white/15">
              {[
                { label: "Commitment", value: (opp.commitment?.replace("_", " ") || "Open").replace(/^./, (c) => c.toUpperCase()) },
                { label: "Location", value: opp.location },
                { label: "Pay", value: comp.pay || (opp.commitment === "equity_only" ? "Equity only" : opp.pay_unpaid ? "Unpaid" : "Not listed yet") },
                { label: "Equity", value: comp.equity?.replace(/\s*equity$/i, "") || "None listed" },
                ...(opp.experience_level ? [{ label: "Experience", value: opp.experience_level }] : []),
              ].map((d) => (
                <div key={d.label} className="flex justify-between gap-6 border-b border-white/15 py-3">
                  <dt className="text-on-surface-variant">{d.label}</dt>
                  <dd className="text-right font-semibold">{d.value}</dd>
                </div>
              ))}
            </dl>
            <ReportButton kind="role" id={opp.id} what="this role" className="mt-3 inline-flex min-h-11 items-center text-sm text-on-surface-variant underline underline-offset-4 hover:text-white" />
            {!comp.pay && !opp.pay_unpaid && opp.commitment !== "equity_only" && (
              <p className="mt-4 text-[15px] leading-relaxed text-on-surface-variant">
                {opp.startup_name} hasn&apos;t listed pay for this role yet. It&apos;s fair to ask about pay before an interview.
              </p>
            )}
          </aside>
        </div>

        <footer className="mt-12 flex flex-wrap gap-x-8 gap-y-3 border-t border-white/15 pt-6 font-semibold">
          <Link href={`/startup/${opp.startup_slug}`} className="underline underline-offset-4">
            About {opp.startup_name}
          </Link>
          <Link href="/opportunities" className="underline underline-offset-4">
            All open roles
          </Link>
        </footer>
      </article>

      <StartYourOwn />
    </div>
  );
}
