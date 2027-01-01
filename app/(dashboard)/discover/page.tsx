import type { Metadata } from "next";
import { AppHeader } from "@/components/layout/app-header";
import { createPageMetadata } from "@/lib/seo/config";
import { getPublicStartups } from "@/lib/seo/public-data";
import { buildWebPageSchema } from "@/lib/seo/jsonld";
import { JsonLd } from "@/components/seo/json-ld";
import { Breadcrumbs } from "@/components/seo/breadcrumbs";
import { DiscoverClient } from "./discover-client";

export const revalidate = 300;

export const metadata: Metadata = createPageMetadata({
  title: "Discover Startups and Student Projects",
  description:
    "Browse early-stage startups and student projects on AlloySphere. See what each team is building, follow its progress and find open roles.",
  path: "/discover",
  keywords: [
    "discover startups",
    "startup directory",
    "early stage startups",
    "seed stage startups",
    "AlloySphere startups",
  ],
});

interface DiscoverPageProps {
  searchParams: Promise<{ q?: string; thesis?: string }>;
}

export default async function DiscoverPage({ searchParams }: DiscoverPageProps) {
  const [{ q, thesis }, startups] = await Promise.all([
    searchParams,
    getPublicStartups(100),
  ]);

  const initialQuery = typeof q === "string" ? q : "";

  return (
    <div className="w-full max-w-[74rem] mx-auto">
      <JsonLd
        data={buildWebPageSchema({
          title: "Discover Startups – Browse Active Ventures",
          description:
            "Explore active public startups, stages, and team opportunities on AlloySphere.",
          path: "/discover",
          type: "CollectionPage",
        })}
      />

      <Breadcrumbs
        items={[
          { name: "Home", path: "/" },
          { name: "Discover startups", path: "/discover" },
        ]}
      />

      <AppHeader art="discover" title="Startups building in the open" lead="See what early-stage startups have made so far, follow the ones you like, and find out who is hiring." />

      <DiscoverClient initialStartups={startups} initialQuery={initialQuery} initialThesisOnly={thesis === "1"} />
    </div>
  );
}
