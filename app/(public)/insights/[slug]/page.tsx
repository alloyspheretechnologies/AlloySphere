import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createPageMetadata } from "@/lib/seo/config";
import { INSIGHT_ARTICLES, getInsightBySlug } from "@/lib/seo/insights-data";
import { buildArticleSchema } from "@/lib/seo/jsonld";
import { JsonLd } from "@/components/seo/json-ld";
import { Breadcrumbs } from "@/components/seo/breadcrumbs";

interface ArticlePageProps {
  params: Promise<{ slug: string }>;
}

export function generateStaticParams() {
  return INSIGHT_ARTICLES.map((article) => ({ slug: article.slug }));
}

export async function generateMetadata({
  params,
}: ArticlePageProps): Promise<Metadata> {
  const { slug } = await params;
  const article = getInsightBySlug(slug);

  if (!article) {
    return {
      title: "Article Not Found",
    };
  }

  return createPageMetadata({
    title: article.title,
    description: article.description,
    path: `/insights/${article.slug}`,
    type: "article",
    publishedTime: article.publishedAt,
    modifiedTime: article.updatedAt,
    authors: [article.authorName],
    keywords: article.keywords,
  });
}

export default async function InsightArticlePage({ params }: ArticlePageProps) {
  const { slug } = await params;
  const article = getInsightBySlug(slug);

  if (!article) {
    notFound();
  }

  return (
    <div className="w-full max-w-[820px] mx-auto animate-in fade-in">
      <JsonLd data={buildArticleSchema(article)} />

      <Breadcrumbs
        items={[
          { name: "Home", path: "/" },
          { name: "Insights", path: "/insights" },
          { name: article.title, path: `/insights/${article.slug}` },
        ]}
      />

      <article className="glass-panel p-6 sm:p-10 rounded-3xl border border-white/10 space-y-8">
        <header className="space-y-4 border-b border-white/10 pb-6">
          <div className="flex flex-wrap items-center gap-3 text-xs text-on-surface-variant">
            <span className="px-2.5 py-0.5 rounded-full bg-white/5 border border-white/10 text-white font-semibold">
              {article.category}
            </span>
            <span>{article.readingTime}</span>
            <span>&bull;</span>
            <time dateTime={article.publishedAt}>
              Published{" "}
              {new Date(article.publishedAt).toLocaleDateString("en-US", {
                month: "long",
                day: "numeric",
                year: "numeric",
              })}
            </time>
          </div>

          <h1 className="text-2xl sm:text-4xl font-bold text-white leading-tight">
            {article.title}
          </h1>

          <p className="text-base text-on-surface-variant leading-relaxed">
            {article.description}
          </p>

          <div className="pt-2 text-xs text-on-surface-variant">
            By <span className="text-white font-medium">{article.authorName}</span>{" "}
            &mdash; {article.authorRole}
          </div>
        </header>

        <div className="space-y-8">
          {article.sections.map((sec) => (
            <section key={sec.heading} className="space-y-3">
              <h2 className="text-xl font-bold text-white">{sec.heading}</h2>
              {sec.paragraphs.map((p, idx) => (
                <p
                  key={idx}
                  className="text-sm sm:text-base text-on-surface-variant leading-relaxed"
                >
                  {p}
                </p>
              ))}
            </section>
          ))}
        </div>

        <footer className="pt-6 border-t border-white/10 space-y-4">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-white">
            Explore Related Ecosystem Resources
          </h2>
          <div className="flex flex-wrap gap-3">
            {article.relatedLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-sm text-white hover:bg-white/10 transition-colors"
              >
                {link.label} &rarr;
              </Link>
            ))}
            <Link
              href="/insights"
              className="px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-sm text-on-surface-variant hover:text-white transition-colors"
            >
              All Insights
            </Link>
          </div>
        </footer>
      </article>
    </div>
  );
}
