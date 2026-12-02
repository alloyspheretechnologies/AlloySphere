import type { Metadata } from "next";
import Link from "next/link";
import { createPageMetadata } from "@/lib/seo/config";
import { INSIGHT_ARTICLES } from "@/lib/seo/insights-data";
import { buildWebPageSchema } from "@/lib/seo/jsonld";
import { JsonLd } from "@/components/seo/json-ld";
import { Breadcrumbs } from "@/components/seo/breadcrumbs";

export const metadata: Metadata = createPageMetadata({
  title: "Insights & Startup Playbooks",
  description:
    "Research and practical playbooks for startup founders, early builders, and seed investors on execution, hiring, and transparent growth.",
  path: "/insights",
  keywords: [
    "startup insights",
    "startup playbooks",
    "founding team hiring",
    "pre-seed fundraising",
    "AlloySphere insights",
  ],
});

export default function InsightsIndexPage() {
  return (
    <div className="w-full max-w-[1100px] mx-auto animate-in fade-in space-y-8">
      <JsonLd
        data={buildWebPageSchema({
          title: "Insights & Startup Playbooks | AlloySphere",
          description:
            "Editorial guides and research for founders, talent, and investors.",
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

      <header className="glass-panel p-8 rounded-3xl border border-white/10">
        <span className="text-xs uppercase tracking-wider text-on-surface-variant font-semibold">
          Editorial &amp; Research
        </span>
        <h1 className="text-3xl sm:text-4xl font-bold text-white mt-2 mb-3">
          AlloySphere Insights &amp; Playbooks
        </h1>
        <p className="text-base text-on-surface-variant max-w-2xl leading-relaxed">
          Practical guides on building execution-first startup teams, sharing
          credible product progress, and evaluating early-stage roles.
        </p>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {INSIGHT_ARTICLES.map((article) => (
          <article
            key={article.slug}
            className="glass-panel p-6 rounded-2xl border border-white/10 hover:border-white/25 transition-all flex flex-col"
          >
            <div className="flex items-center justify-between gap-2 text-xs text-on-surface-variant mb-3">
              <span className="px-2.5 py-0.5 rounded-full bg-white/5 border border-white/10 text-white font-medium">
                {article.category}
              </span>
              <span>{article.readingTime}</span>
            </div>

            <h2 className="text-lg font-bold text-white mb-2 leading-snug">
              <Link href={`/insights/${article.slug}`} className="hover:underline">
                {article.title}
              </Link>
            </h2>

            <p className="text-sm text-on-surface-variant leading-relaxed mb-6 flex-1">
              {article.description}
            </p>

            <div className="pt-4 border-t border-white/5 flex items-center justify-between text-xs text-on-surface-variant">
              <span>{article.authorName}</span>
              <time dateTime={article.publishedAt}>
                {new Date(article.publishedAt).toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })}
              </time>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
