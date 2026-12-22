import type { Metadata } from "next";
import Link from "next/link";
import { LiveNetwork } from "@/components/landing/live-network";
import { CohortBand, CohortNote } from "@/components/landing/cohort-band";
import { Story } from "@/components/landing/story";
import { getCohortOverview, getPublicStartups, getPublicOpportunities } from "@/lib/seo/public-data";
import { PublicNavbar, PublicFooter } from "@/components/layout/public-shell";
import { JsonLd } from "@/components/seo/json-ld";
import {
  DEFAULT_TITLE,
  DEFAULT_DESCRIPTION,
  DEFAULT_KEYWORDS,
  SITE_URL,
  SITE_NAME,
} from "@/lib/seo/config";
import {
  buildOrganizationSchema,
  buildWebSiteSchema,
  buildWebPageSchema,
} from "@/lib/seo/jsonld";

export const metadata: Metadata = {
  title: {
    absolute: DEFAULT_TITLE,
  },
  description: DEFAULT_DESCRIPTION,
  keywords: DEFAULT_KEYWORDS,
  alternates: {
    canonical: `${SITE_URL}/`,
  },
  openGraph: {
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
    url: `${SITE_URL}/`,
    siteName: SITE_NAME,
    type: "website",
    images: [
      {
        url: `${SITE_URL}/opengraph-image`,
        width: 1200,
        height: 630,
        alt: DEFAULT_TITLE,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
    images: [`${SITE_URL}/opengraph-image`],
  },
};

// Live startup and role counts on the page, refreshed every 5 minutes.
export const revalidate = 300;

const GUIDES = [
  { href: "/insights", title: "Founder guides", body: "Building a team, writing a startup profile, judging an early offer." },
  { href: "/pricing", title: "Pricing", body: "Free for talent and investors. Founders start free." },
  { href: "/about", title: "About us", body: "Who builds AlloySphere, and how your private data is protected." },
];

export default async function LandingPage() {
  const [startups, opportunities, { cohort }] = await Promise.all([
    getPublicStartups(50),
    getPublicOpportunities(100),
    getCohortOverview("cohort-1"),
  ]);

  return (
    <div className="min-h-screen bg-graphite text-foreground flex flex-col">
      <JsonLd data={buildOrganizationSchema()} />
      <JsonLd data={buildWebSiteSchema()} />
      <JsonLd
        data={buildWebPageSchema({
          title: DEFAULT_TITLE,
          description: DEFAULT_DESCRIPTION,
          path: "/",
        })}
      />

      <PublicNavbar />

      <main className="w-full flex-1">
        <Story cohort={<CohortNote cohort={cohort} />} />

        <div className="theme-cloud">
          <LiveNetwork startups={startups} opportunities={opportunities} />
          <CohortBand cohort={cohort} />

          <nav aria-label="Read more" className="mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:px-12">
            <ul className="grid gap-x-10 md:grid-cols-3">
              {GUIDES.map((guide) => (
                <li key={guide.href} className="border-t border-white/20">
                  <Link href={guide.href} className="group block py-6">
                    <span className="text-xl font-semibold underline-offset-4 group-hover:underline">{guide.title}</span>
                    <span className="mt-1 block text-on-surface-variant">{guide.body}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        <section aria-labelledby="why-heading" className="bg-sunshine text-graphite">
          <div className="mx-auto max-w-7xl px-5 py-24 sm:px-8 lg:px-12 lg:py-32">
            <h2 id="why-heading" className="display text-[clamp(2.4rem,7.6vw,6.6rem)]">
              100 emails. 500 calls. Almost no replies.
            </h2>
            <div className="mt-10 flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
              <p className="max-w-[38rem] text-lg leading-relaxed">
                That was our founder, trying to get a startup noticed. AlloySphere exists so the next founder can point to real
                work instead. We make introductions. We don&apos;t promise funding or jobs.
              </p>
              <Link
                href="/role-selection"
                className="inline-flex min-h-14 shrink-0 items-center justify-center rounded-lg bg-graphite px-9 text-lg font-semibold text-cloud transition-colors hover:bg-[#34383f]"
              >
                Start free
              </Link>
            </div>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
