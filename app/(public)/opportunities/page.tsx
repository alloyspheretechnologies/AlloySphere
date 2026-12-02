import type { Metadata } from "next";
import Link from "next/link";
import { createPageMetadata } from "@/lib/seo/config";
import { getPublicOpportunities } from "@/lib/seo/public-data";
import { buildWebPageSchema } from "@/lib/seo/jsonld";
import { JsonLd } from "@/components/seo/json-ld";
import { Breadcrumbs } from "@/components/seo/breadcrumbs";
import { JobsClient } from "@/app/(dashboard)/jobs/jobs-client";

export const revalidate = 300;

export const metadata: Metadata = createPageMetadata({
  title: "Startup Opportunities – Engineering, Product & Founding Roles",
  description:
    "Discover open startup jobs, co-founder roles, and builder missions across active ventures on AlloySphere.",
  path: "/opportunities",
  keywords: [
    "startup jobs",
    "startup opportunities",
    "founding engineer jobs",
    "early stage startup roles",
    "AlloySphere jobs",
  ],
});

export default async function OpportunitiesPage() {
  const opportunities = await getPublicOpportunities(50);

  return (
    <div className="w-full max-w-[1400px] mx-auto animate-in fade-in">
      <JsonLd
        data={buildWebPageSchema({
          title: "Startup Opportunities – Engineering, Product & Founding Roles",
          description:
            "Open roles and builder opportunities across active startups on AlloySphere.",
          path: "/opportunities",
          type: "CollectionPage",
        })}
      />

      <Breadcrumbs
        items={[
          { name: "Home", path: "/" },
          { name: "Opportunities", path: "/opportunities" },
        ]}
      />

      <header className="mb-8 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-on-surface">
            Startup Opportunities
          </h1>
          <p className="text-on-surface-variant mt-2">
            Explore open full-time, part-time, contract, and founding builder
            roles across active AlloySphere startups.
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs sm:text-sm">
          <Link
            href="/discover"
            className="px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-white hover:bg-white/10 transition-colors"
          >
            Discover Startups
          </Link>
          <Link
            href="/insights"
            className="px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-on-surface-variant hover:text-white transition-colors"
          >
            Career Insights
          </Link>
        </div>
      </header>

      <JobsClient initialOpportunities={opportunities} />
    </div>
  );
}
