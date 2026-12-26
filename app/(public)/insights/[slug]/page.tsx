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
    <div className="w-full max-w-[74rem] mx-auto">
      <JsonLd data={buildArticleSchema(article)} />

      <Breadcrumbs
        items={[
          { name: "Home", path: "/" },
          { name: "Insights", path: "/insights" },
          { name: article.title, path: `/insights/${article.slug}` },
        ]}
      />

      <article className="mx-auto max-w-[46rem]">
        <header className="pb-10 pt-4 sm:pt-8">
          <h1 className="text-[clamp(2rem,4.6vw,3.5rem)] font-bold leading-[1.05]">{article.title}</h1>
          <p className="mt-6 text-xl leading-relaxed text-on-surface-variant">{article.description}</p>
          <p className="mt-6 text-on-surface-variant">
            By <span className="font-semibold text-white">{article.authorName}</span>, {article.authorRole}. Published{" "}
            <time dateTime={article.publishedAt}>
              {new Date(article.publishedAt).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}
            </time>
            , {article.readingTime}.
          </p>
        </header>

        <div className="space-y-10 border-t border-white/20 pt-10">
          {article.sections.map((sec) => (
            <section key={sec.heading}>
              <h2 className="text-2xl font-bold">{sec.heading}</h2>
              {sec.paragraphs.map((p, idx) => (
                <p key={idx} className="mt-4 text-lg leading-[1.7]">
                  {p}
                </p>
              ))}
              {sec.list && (
                <ul className="mt-5 border-b border-white/20">
                  {sec.list.map((item) => (
                    <li key={item} className="border-t border-white/20 py-3.5 text-lg leading-relaxed">
                      {item}
                    </li>
                  ))}
                </ul>
              )}
              {sec.copy && (
                <blockquote className="mt-5 border border-white/20 p-5 text-lg leading-[1.7] sm:p-6">{sec.copy}</blockquote>
              )}
            </section>
          ))}
        </div>

        {article.sources && (
          <section className="mt-12 border-t border-white/20 pt-8">
            <h2 className="text-xl font-bold">Sources</h2>
            <ul className="mt-4 space-y-3">
              {article.sources.map((source) => (
                <li key={source.href}>
                  <a
                    href={source.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-base underline underline-offset-4 [overflow-wrap:anywhere]"
                  >
                    {source.label}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}

        <footer className="mt-12 border-t border-white/20 pt-8">
          <h2 className="text-xl font-bold">Where to go next</h2>
          <ul className="mt-4 space-y-1">
            {[...article.relatedLinks, { href: "/insights", label: "All guides" }].map((link) => (
              <li key={link.href}>
                <Link href={link.href} className="inline-flex min-h-11 items-center text-lg font-semibold underline underline-offset-4">
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </footer>
      </article>
    </div>
  );
}
