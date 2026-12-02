import type { Metadata } from "next";
import Link from "next/link";
import { createPageMetadata } from "@/lib/seo/config";
import { getPublicStartups } from "@/lib/seo/public-data";
import { buildWebPageSchema } from "@/lib/seo/jsonld";
import { JsonLd } from "@/components/seo/json-ld";
import { Breadcrumbs } from "@/components/seo/breadcrumbs";
import { DiscoverClient } from "./discover-client";

export const revalidate = 300;

export const metadata: Metadata = createPageMetadata({
  title: "Discover Startups – Browse Active Ventures",
  description:
    "Explore verified startups across AI, SaaS, Fintech, HealthTech, and emerging sectors on AlloySphere. View public startup profiles, journeys, and open team roles.",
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
  searchParams: Promise<{ q?: string }>;
}

export default async function DiscoverPage({ searchParams }: DiscoverPageProps) {
  const [{ q }, startups] = await Promise.all([
    searchParams,
    getPublicStartups(50),
  ]);

  const initialQuery = typeof q === "string" ? q : "";

  return (
    <div className="w-full max-w-[1600px] mx-auto animate-in fade-in">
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
          { name: "Discover Startups", path: "/discover" },
        ]}
      />

      <header className="mb-8 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-on-surface">
            Discover Startups
          </h1>
          <p className="text-on-surface-variant mt-2">
            Explore active ventures across the AlloySphere ecosystem, review
            their public journeys, and connect with founding teams.
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs sm:text-sm">
          <Link
            href="/opportunities"
            className="px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-white hover:bg-white/10 transition-colors"
          >
            Browse Opportunities
          </Link>
          <Link
            href="/insights"
            className="px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-on-surface-variant hover:text-white transition-colors"
          >
            Startup Insights
          </Link>
        </div>
      </header>

      <DiscoverClient initialStartups={startups} initialQuery={initialQuery} />
    </div>
  );
}
