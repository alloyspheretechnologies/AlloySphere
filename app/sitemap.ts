import type { MetadataRoute } from "next";
import { buildCanonicalUrl } from "@/lib/seo/config";
import { INSIGHT_ARTICLES } from "@/lib/seo/insights-data";
import {
  getPublicStartups,
  getPublicOpportunities,
  getPublicOptInTalents,
  getStartupIdsWithUpdates,
} from "@/lib/seo/public-data";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Static pages carry no lastModified: search engines stop trusting dates that
  // change on every request.
  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: buildCanonicalUrl("/"),
      changeFrequency: "daily",
      priority: 1.0,
    },
    {
      url: buildCanonicalUrl("/discover"),
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: buildCanonicalUrl("/opportunities"),
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: buildCanonicalUrl("/insights"),
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: buildCanonicalUrl("/about"),
      changeFrequency: "monthly",
      priority: 0.7,
    },
    {
      url: buildCanonicalUrl("/contact"),
      changeFrequency: "monthly",
      priority: 0.6,
    },
    {
      url: buildCanonicalUrl("/cohort"),
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: buildCanonicalUrl("/pricing"),
      changeFrequency: "monthly",
      priority: 0.7,
    },
    {
      url: buildCanonicalUrl("/terms"),
      changeFrequency: "yearly",
      priority: 0.3,
    },
    {
      url: buildCanonicalUrl("/privacy"),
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

  const [startups, opportunities, talents, withUpdates] = await Promise.all([
    getPublicStartups(500),
    getPublicOpportunities(500),
    getPublicOptInTalents(500),
    getStartupIdsWithUpdates(),
  ]);

  const startupRoutes: MetadataRoute.Sitemap = startups.flatMap((startup) => {
    const lastMod = startup.updated_at ? new Date(startup.updated_at) : undefined;
    return [
      {
        url: buildCanonicalUrl(`/startup/${startup.slug}`),
        lastModified: lastMod,
        changeFrequency: "daily" as const,
        priority: 0.85,
      },
      // An empty journey page has nothing to index (it is also marked noindex).
      ...(withUpdates.includes(startup.id)
        ? [
            {
              url: buildCanonicalUrl(`/startup/${startup.slug}/journey`),
              lastModified: lastMod,
              changeFrequency: "weekly" as const,
              priority: 0.7,
            },
          ]
        : []),
    ];
  });

  const opportunityRoutes: MetadataRoute.Sitemap = opportunities.map((opp) => ({
    url: buildCanonicalUrl(`/opportunities/${opp.id}`),
    lastModified: opp.updated_at ? new Date(opp.updated_at) : undefined,
    changeFrequency: "daily" as const,
    priority: 0.8,
  }));

  const talentRoutes: MetadataRoute.Sitemap = talents.map((talent) => ({
    url: buildCanonicalUrl(`/talent/${talent.id}`),
    lastModified: talent.updated_at ? new Date(talent.updated_at) : undefined,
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
