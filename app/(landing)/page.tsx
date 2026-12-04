import type { Metadata } from "next";
import Link from "next/link";
import ScrollPortraitWallDemo from "@/components/demo/demo";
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

export default function LandingPage() {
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
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-white text-xs font-label-md tracking-wider uppercase mb-4 holographic-lift">
              <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
              System Online v3.0
            </div>

            <h1 className="text-5xl sm:text-6xl md:text-8xl font-display-lg font-bold tracking-tight text-white leading-tight">
              The Startup <br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-white to-primary">
                Operating System
              </span>
            </h1>

            <p className="text-lg sm:text-xl text-on-surface-variant max-w-2xl mx-auto font-body-lg mt-6">
              Command center for high-growth ventures. Unify your data, team, and
              investors in a single, high-fidelity workspace.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-8">
              <Link
                href="/role-selection"
                className="px-8 py-3 bg-primary text-on-primary rounded-lg font-semibold hover:bg-primary/90 transition-all shadow-[0_0_24px_rgba(255,210,63,0.3)] w-full sm:w-auto"
              >
                Start Building
              </Link>
              <Link
                href="/discover"
                className="px-8 py-3 glass-panel text-white rounded-lg font-semibold hover:bg-white/10 transition-all btn-glow w-full sm:w-auto flex items-center justify-center gap-2 border border-white/20"
              >
                Discover Startups
              </Link>
            </div>

            <nav
              aria-label="Explore AlloySphere"
              className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 pt-4 text-xs sm:text-sm text-on-surface-variant"
            >
              <Link href="/opportunities" className="hover:text-white transition-colors">
                Explore Open Opportunities &rarr;
              </Link>
              <Link href="/insights" className="hover:text-white transition-colors">
                Read Startup Insights &rarr;
              </Link>
              <Link href="/about" className="hover:text-white transition-colors">
                About the Platform &rarr;
              </Link>
            </nav>
          </div>
        </section>

        {/* GSAP Component Section */}
        <section
          id="demo"
          className="w-full relative z-10 border-t border-white/5 bg-background"
        >
          <div className="text-center pt-24 pb-8 px-4" data-aos="fade-up">
            <h2 className="text-3xl sm:text-4xl font-bold text-white mb-4">
              Discover the Network
            </h2>
            <p className="text-on-surface-variant max-w-xl mx-auto">
              Scroll to explore the founders, builders, and investors
              collaborating across the AlloySphere ecosystem.
            </p>
          </div>
          <ScrollPortraitWallDemo />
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
                One Ecosystem for Founders, Talent &amp; Investors
              </h2>
              <p className="text-on-surface-variant max-w-2xl mx-auto text-sm sm:text-base">
                Explore public startup profiles, open builder roles, and
                practical execution research across AlloySphere.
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
                  Browse active ventures by stage and industry, track public
                  startup journeys, and inspect open team missions.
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
                  Find engineering, product, design, and founding builder roles
                  across early-stage and growth startups.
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
                  Read playbooks on team building, execution telemetry, and
                  evaluating early-stage opportunities.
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
