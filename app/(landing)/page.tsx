import type { Metadata } from "next";
import Link from "next/link";
import { LiveNetwork } from "@/components/landing/live-network";
import { getPublicStartups, getPublicOpportunities } from "@/lib/seo/public-data";
import { ThreeBackground } from "@/components/ui/three-background";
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

const PATHS = [
  {
    who: "Founders",
    line: "Show what you've built, not just what you plan to build.",
    steps: ["Create a free startup profile", "Post open roles and review applicants", "Get found by investors browsing startups"],
    href: "/role-selection",
    cta: "Create your startup profile",
  },
  {
    who: "Talent",
    line: "Your first startup role doesn't need connections. It needs proof of work.",
    steps: ["Add your skills once", "See roles matched to them, with pay where listed", "Apply in one click and track every reply"],
    href: "/opportunities",
    cta: "Browse open roles",
  },
  {
    who: "Investors",
    line: "Early-stage startups in one place. Evidence first, no hype.",
    steps: ["Browse startups by stage", "Follow the ones you like", "Send a pitch request when you want to talk"],
    href: "/discover",
    cta: "Browse startups",
  },
];

export default async function LandingPage() {
  const [startups, opportunities] = await Promise.all([
    getPublicStartups(50),
    getPublicOpportunities(100),
  ]);

  return (
    <div className="min-h-screen bg-transparent text-foreground flex flex-col items-center relative">
      <JsonLd data={buildOrganizationSchema()} />
      <JsonLd data={buildWebSiteSchema()} />
      <JsonLd
        data={buildWebPageSchema({
          title: DEFAULT_TITLE,
          description: DEFAULT_DESCRIPTION,
          path: "/",
        })}
      />

      <ThreeBackground />
      <PublicNavbar />

      <main className="w-full flex-1 flex flex-col items-center">
        {/* Hero Section */}
        <section
          className="w-full relative flex flex-col items-center justify-center min-h-screen px-4 text-center overflow-hidden pt-24"
          data-aos="fade-up"
        >
          <div className="relative z-10 space-y-6 max-w-4xl mx-auto">
            <Link
              href="/cohort"
              className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-white text-xs font-label-md tracking-wider uppercase mb-4 holographic-lift hover:border-primary/60 transition-colors"
            >
              <span className="w-2 h-2 rounded-full bg-primary" />
              Founders: Investor-Ready Cohort 1 is free &middot; Apply &rarr;
            </Link>

            <h1 className="text-5xl sm:text-6xl md:text-8xl font-display-lg font-bold tracking-tight text-white leading-tight">
              Real progress. <br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-white to-primary">
                The right people.
              </span>
            </h1>

            <p className="text-lg sm:text-xl text-on-surface-variant max-w-2xl mx-auto font-body-lg mt-6">
              AlloySphere is where early-stage founders show what they&apos;ve
              built, hire their first team, and get seen by investors. Talent
              find startup roles matched to their skills.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-8">
              <Link
                href="/role-selection"
                className="px-8 py-3 bg-primary text-on-primary rounded-lg font-semibold hover:bg-primary/90 transition-all shadow-[0_0_24px_rgba(255,210,63,0.3)] w-full sm:w-auto"
              >
                Start free
              </Link>
              <Link
                href="/discover"
                className="px-8 py-3 glass-panel text-white rounded-lg font-semibold hover:bg-white/10 transition-all btn-glow w-full sm:w-auto flex items-center justify-center gap-2 border border-white/20"
              >
                Browse startups
              </Link>
            </div>

            <nav
              aria-label="Explore AlloySphere"
              className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 pt-4 text-xs sm:text-sm text-on-surface-variant"
            >
              <Link href="/cohort" className="hover:text-white transition-colors">
                Join Cohort 1 &rarr;
              </Link>
              <Link href="/opportunities" className="hover:text-white transition-colors">
                See open roles &rarr;
              </Link>
              <Link href="/insights" className="hover:text-white transition-colors">
                Read founder guides &rarr;
              </Link>
              <Link href="/about" className="hover:text-white transition-colors">
                Why we built this &rarr;
              </Link>
            </nav>
          </div>
        </section>

        {/* Live network: real startups and roles from the database */}
        <section
          id="network"
          aria-labelledby="network-heading"
          className="w-full relative z-10 border-t border-white/5 bg-background"
        >
          <div className="text-center pt-24 pb-10 px-4" data-aos="fade-up">
            <h2 id="network-heading" className="text-3xl sm:text-4xl font-bold text-white mb-4">
              On AlloySphere right now
            </h2>
            <p className="text-on-surface-variant max-w-xl mx-auto">
              Real startups, real open roles. No stock photos, no made-up numbers.
            </p>
          </div>
          <LiveNetwork startups={startups} opportunities={opportunities} />
        </section>

        {/* How it works, per audience */}
        <section
          aria-labelledby="how-heading"
          className="w-full py-20 px-6 border-t border-white/5 bg-background relative z-10"
        >
          <div className="max-w-6xl mx-auto">
            <h2 id="how-heading" className="text-3xl font-bold text-white mb-3 text-center">
              How it works
            </h2>
            <p className="text-on-surface-variant max-w-2xl mx-auto text-sm sm:text-base text-center mb-12">
              Built by a founder who sent 100 emails and made 500 calls and heard almost nothing back.
              AlloySphere introduces. It doesn&apos;t promise funding or jobs.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {PATHS.map((p) => (
                <div key={p.who} className="glass-panel p-6 rounded-2xl border border-white/10 flex flex-col">
                  <h3 className="text-lg font-bold text-white">{p.who}</h3>
                  <p className="text-sm text-on-surface-variant mt-1 mb-4">{p.line}</p>
                  <ol className="space-y-2 text-sm text-on-surface flex-1">
                    {p.steps.map((step, i) => (
                      <li key={step} className="flex gap-3">
                        <span className="w-5 h-5 shrink-0 rounded-full bg-primary/15 text-primary text-xs font-bold flex items-center justify-center">
                          {i + 1}
                        </span>
                        {step}
                      </li>
                    ))}
                  </ol>
                  <Link href={p.href} className="mt-6 text-sm font-semibold text-primary hover:underline">
                    {p.cta} &rarr;
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Ecosystem Pathways for Search & Internal Linking */}
        <section
          aria-labelledby="ecosystem-pathways"
          className="w-full py-20 px-6 border-t border-white/5 bg-background relative z-10"
        >
          <div className="max-w-6xl mx-auto">
            <div className="text-center mb-12">
              <h2
                id="ecosystem-pathways"
                className="text-3xl font-bold text-white mb-3"
              >
                Start exploring, no account needed
              </h2>
              <p className="text-on-surface-variant max-w-2xl mx-auto text-sm sm:text-base">
                Look around first. Sign up when you&apos;re ready to post, apply
                or follow.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <Link
                href="/discover"
                className="glass-panel p-6 rounded-2xl border border-white/10 hover:border-white/25 transition-all group"
              >
                <h3 className="text-lg font-bold text-white mb-2 group-hover:underline">
                  Discover Startups
                </h3>
                <p className="text-sm text-on-surface-variant leading-relaxed">
                  Browse startups by stage and industry, read their journey, and
                  see who&apos;s hiring.
                </p>
              </Link>

              <Link
                href="/opportunities"
                className="glass-panel p-6 rounded-2xl border border-white/10 hover:border-white/25 transition-all group"
              >
                <h3 className="text-lg font-bold text-white mb-2 group-hover:underline">
                  Startup Opportunities
                </h3>
                <p className="text-sm text-on-surface-variant leading-relaxed">
                  Engineering, product, design and founding roles at early-stage
                  startups.
                </p>
              </Link>

              <Link
                href="/insights"
                className="glass-panel p-6 rounded-2xl border border-white/10 hover:border-white/25 transition-all group"
              >
                <h3 className="text-lg font-bold text-white mb-2 group-hover:underline">
                  Insights &amp; Guides
                </h3>
                <p className="text-sm text-on-surface-variant leading-relaxed">
                  Practical guides on building a team, writing a startup
                  profile, and judging an early-stage offer.
                </p>
              </Link>
            </div>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
