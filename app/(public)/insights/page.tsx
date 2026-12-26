import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import Link from "next/link";
import { createPageMetadata } from "@/lib/seo/config";
import { INSIGHT_ARTICLES } from "@/lib/seo/insights-data";
import { buildWebPageSchema } from "@/lib/seo/jsonld";
import { JsonLd } from "@/components/seo/json-ld";
import { Breadcrumbs } from "@/components/seo/breadcrumbs";

export const metadata: Metadata = createPageMetadata({
  title: "Guides for student founders and first teams",
  description:
    "Short guides for students building a startup in India: finding teammates, splitting equity, who owns a college project, prototype grants and first users.",
  path: "/insights",
  keywords: [
    "student startup guide India",
    "find teammates for startup",
    "co-founder equity split India",
    "prototype grants for students",
    "hackathon project to startup",
  ],
});

export default function InsightsIndexPage() {
  return (
    <div className="w-full max-w-[74rem] mx-auto">
      <JsonLd
        data={buildWebPageSchema({
          title: "Guides for student founders and first teams | AlloySphere",
          description:
            "Short guides for students building a startup in India.",
          path: "/insights",
          type: "CollectionPage",
        })}
      />

      <Breadcrumbs
        items={[
          { name: "Home", path: "/" },
          { name: "Insights", path: "/insights" },
        ]}
      />

      <PageHeader
        title="Guides for building early"
        lead="Short, practical reads on finding teammates, sharing equity, getting first users, and judging an early-stage offer."
      />

      <ul className="border-b border-white/20">
        {INSIGHT_ARTICLES.map((article) => (
          <li key={article.slug} className="border-t border-white/20">
            <article>
              <Link
                href={`/insights/${article.slug}`}
                className="group grid gap-x-12 gap-y-3 py-8 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:py-10"
              >
                <h2 className="text-2xl font-bold leading-tight underline-offset-4 group-hover:underline sm:text-3xl">
                  {article.title}
                </h2>
                <div>
                  <p className="text-lg leading-relaxed text-on-surface-variant">{article.description}</p>
                  <p className="mt-4 text-sm text-on-surface-variant">
                    {article.category}, {article.readingTime}.{" "}
                    <time dateTime={article.publishedAt}>
                      {new Date(article.publishedAt).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </time>
                  </p>
                </div>
              </Link>
            </article>
          </li>
        ))}
      </ul>
    </div>
  );
}
