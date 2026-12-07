import type { MetadataRoute } from "next";
import { buildCanonicalUrl } from "@/lib/seo/config";
import { INSIGHT_ARTICLES } from "@/lib/seo/insights-data";
import {
  getPublicStartups,
  getPublicOpportunities,
  getPublicOptInTalents,
} from "@/lib/seo/public-data";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: buildCanonicalUrl("/"),
      lastModified: now,
      changeFrequency: "daily",
      priority: 1.0,
    },
    {
      url: buildCanonicalUrl("/discover"),
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: buildCanonicalUrl("/opportunities"),
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: buildCanonicalUrl("/insights"),
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: buildCanonicalUrl("/about"),
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.7,
    },
    {
      url: buildCanonicalUrl("/contact"),
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.6,
    },
    {
      url: buildCanonicalUrl("/cohort"),
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: buildCanonicalUrl("/pricing"),
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.7,
    },
    {
      url: buildCanonicalUrl("/terms"),
      lastModified: now,
      changeFrequency: "yearly",
      priority: 0.3,
    },
    {
      url: buildCanonicalUrl("/privacy"),
      lastModified: now,
      changeFrequency: "yearly",
      priority: 0.3,
    },
  ];

  const insightRoutes: MetadataRoute.Sitemap = INSIGHT_ARTICLES.map(
    (article) => ({
      url: buildCanonicalUrl(`/insights/${article.slug}`),
      lastModified: new Date(article.updatedAt),
      changeFrequency: "monthly",
      priority: 0.75,
    })
  );

  const [startups, opportunities, talents] = await Promise.all([
    getPublicStartups(500),
    getPublicOpportunities(500),
    getPublicOptInTalents(500),
  ]);

  const startupRoutes: MetadataRoute.Sitemap = startups.flatMap((startup) => {
    const lastMod = startup.updated_at ? new Date(startup.updated_at) : now;
    return [
      {
        url: buildCanonicalUrl(`/startup/${startup.slug}`),
        lastModified: lastMod,
        changeFrequency: "daily" as const,
        priority: 0.85,
      },
      {
        url: buildCanonicalUrl(`/startup/${startup.slug}/journey`),
        lastModified: lastMod,
        changeFrequency: "weekly" as const,
        priority: 0.7,
      },
    ];
  });

  const opportunityRoutes: MetadataRoute.Sitemap = opportunities.map((opp) => ({
    url: buildCanonicalUrl(`/opportunities/${opp.id}`),
    lastModified: opp.updated_at ? new Date(opp.updated_at) : now,
    changeFrequency: "daily" as const,
    priority: 0.8,
  }));

  const talentRoutes: MetadataRoute.Sitemap = talents.map((talent) => ({
    url: buildCanonicalUrl(`/talent/${talent.id}`),
    lastModified: talent.updated_at ? new Date(talent.updated_at) : now,
    changeFrequency: "weekly" as const,
    priority: 0.6,
  }));

  return [
    ...staticRoutes,
    ...insightRoutes,
    ...startupRoutes,
    ...opportunityRoutes,
    ...talentRoutes,
  ];
}
