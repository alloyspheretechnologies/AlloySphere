import type { Metadata } from "next";
import { AppHeader } from "@/components/layout/app-header";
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
    <div className="w-full max-w-[74rem] mx-auto">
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

      <AppHeader art="work" title="Open roles at startups" lead="Every role comes from a startup on AlloySphere. Browse freely, and sign in when you want to apply." />

      <JobsClient initialOpportunities={opportunities} />
    </div>
  );
}
