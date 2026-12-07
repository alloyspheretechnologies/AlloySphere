import type { Metadata } from "next";
import { createPageMetadata } from "@/lib/seo/config";
import { getPublicOpportunities } from "@/lib/seo/public-data";
import { Breadcrumbs } from "@/components/seo/breadcrumbs";
import { JobsClient } from "./jobs-client";

export const revalidate = 300;

// Canonicalize /jobs to /opportunities to avoid duplicate listing URLs
export const metadata: Metadata = createPageMetadata({
  title: "Startup Opportunities & Roles",
  description:
    "Explore open engineering, product, design, and founding roles at early-stage startups on AlloySphere.",
  path: "/opportunities",
  noIndex: true,
});

export default async function JobsPage() {
  const opportunities = await getPublicOpportunities(50);

  return (
    <div className="w-full max-w-[1600px] mx-auto animate-in fade-in">
      <Breadcrumbs
        items={[
          { name: "Home", path: "/" },
          { name: "Opportunities", path: "/opportunities" },
        ]}
      />

      <header className="mb-8">
        <h1 className="text-3xl font-bold text-on-surface">Opportunities</h1>
        <p className="text-on-surface-variant mt-2">
          Roles at early-stage startups, matched to your skills. Save the ones you like.
        </p>
      </header>

      <JobsClient initialOpportunities={opportunities} />
    </div>
  );
}
