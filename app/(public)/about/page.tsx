import type { Metadata } from "next";
import Link from "next/link";
import { createPageMetadata } from "@/lib/seo/config";
import {
  buildOrganizationSchema,
  buildWebPageSchema,
  buildFaqSchema,
} from "@/lib/seo/jsonld";
import { JsonLd } from "@/components/seo/json-ld";
import { Breadcrumbs } from "@/components/seo/breadcrumbs";
import { CompanyDetails } from "@/components/legal/legal-page";
import { COMPANY } from "@/lib/company";

export const metadata: Metadata = createPageMetadata({
  title: "About AlloySphere – Collaborative Startup Ecosystem",
  description:
    "Learn how AlloySphere unites startup founders, talented builders, and venture investors in one collaborative operating system built for transparent execution.",
  path: "/about",
  keywords: [
    "About AlloySphere",
    "startup operating system",
    "startup ecosystem platform",
    "founder talent investor network",
  ],
});

const PLATFORM_FAQS = [
  {
    question: "Who is AlloySphere built for?",
    answer:
      "AlloySphere is designed for three core participants in the startup lifecycle: founders building and managing early-to-growth ventures, builders and talent seeking impactful roles, and investors evaluating active startup execution.",
  },
  {
    question: "How does AlloySphere protect private startup documents and investor data?",
    answer:
      "Public discovery profiles only show information explicitly marked as public by founders or opted-in talent. Internal workspaces, tasks, roadmaps, private messages, pitch requests, and data room documents remain strictly protected behind authentication and database Row Level Security.",
  },
  {
    question: "Can I browse startups and open opportunities without creating an account?",
    answer:
      "Yes. Public startup profiles, startup journey timelines, and open opportunities are accessible to browse without signing in. Creating an account is only required when applying for roles, following startups, messaging, or managing a workspace.",
  },
];

export default function AboutPage() {
  return (
    <div className="w-full max-w-[1000px] mx-auto animate-in fade-in space-y-10">
      <JsonLd data={buildOrganizationSchema()} />
      <JsonLd
        data={buildWebPageSchema({
          title: "About AlloySphere – Collaborative Startup Ecosystem",
          description:
            "Transparent overview of AlloySphere's platform, mission, and security architecture.",
          path: "/about",
          type: "AboutPage",
        })}
      />
      <JsonLd data={buildFaqSchema(PLATFORM_FAQS)} />

      <Breadcrumbs
        items={[
          { name: "Home", path: "/" },
          { name: "About", path: "/about" },
        ]}
      />

      <header className="glass-panel p-8 sm:p-10 rounded-3xl border border-white/10">
        <span className="text-xs uppercase tracking-wider text-on-surface-variant font-semibold">
          About AlloySphere
        </span>
        <h1 className="text-3xl sm:text-4xl font-bold text-white mt-2 mb-4">
          The Collaborative Operating System for High-Growth Startups
        </h1>
        <p className="text-base text-on-surface-variant leading-relaxed max-w-3xl">
          AlloySphere brings startup discovery, team recruitment, execution
          workspaces, and investor collaboration into a single platform. Instead
          of fragmenting early-stage operations across disconnected job boards,
          spreadsheets, and slide decks, founders and builders collaborate in
          one structured ecosystem.
        </p>
      </header>

      <section aria-labelledby="how-it-works" className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <h2 id="how-it-works" className="sr-only">
          Core Platform Capabilities
        </h2>
        <div className="glass-panel p-6 rounded-2xl border border-white/10">
          <h3 className="text-lg font-bold text-white mb-2">For Founders</h3>
          <p className="text-sm text-on-surface-variant leading-relaxed">
            Publish a public startup profile and milestone journey, recruit
            mission-aligned builders, and run daily execution inside private,
            role-permissioned workspaces.
          </p>
        </div>
        <div className="glass-panel p-6 rounded-2xl border border-white/10">
          <h3 className="text-lg font-bold text-white mb-2">For Talent</h3>
          <p className="text-sm text-on-surface-variant leading-relaxed">
            Discover active ventures by stage and industry, explore transparent
            role expectations and equity details, and apply directly to founding
            teams.
          </p>
        </div>
        <div className="glass-panel p-6 rounded-2xl border border-white/10">
          <h3 className="text-lg font-bold text-white mb-2">For Investors</h3>
          <p className="text-sm text-on-surface-variant leading-relaxed">
            Evaluate startups through ongoing execution updates and public
            milestones, then request structured pitch access through
            authenticated channels.
          </p>
        </div>
      </section>

      <section
        aria-labelledby="trust-privacy"
        className="glass-panel p-8 rounded-2xl border border-white/10 space-y-4"
      >
        <h2 id="trust-privacy" className="text-2xl font-bold text-white">
          Transparency &amp; Security Principles
        </h2>
        <p className="text-sm sm:text-base text-on-surface-variant leading-relaxed">
          We separate public ecosystem discovery from private venture
          operations. Public startup pages and open opportunities are indexed so
          founders can attract talent organically, while internal workspaces,
          messages, financial documents, and private user profiles stay gated
          by server-side authentication and Row Level Security.
        </p>
      </section>

      <section
        aria-labelledby="company-info"
        className="glass-panel p-8 rounded-2xl border border-white/10 space-y-4"
      >
        <h2 id="company-info" className="text-2xl font-bold text-white">
          Company Information
        </h2>
        <p className="text-sm sm:text-base text-on-surface-variant leading-relaxed">
          AlloySphere is built and operated by {COMPANY.legalName}, a private limited
          company incorporated in {COMPANY.country}.
        </p>
        <CompanyDetails className="text-on-surface-variant" />
        <p className="text-sm text-on-surface-variant">
          Read our{" "}
          <Link href="/terms" className="text-white hover:underline">
            Terms of Service
          </Link>{" "}
          and{" "}
          <Link href="/privacy" className="text-white hover:underline">
            Privacy Policy
          </Link>
          .
        </p>
      </section>

      <section aria-labelledby="faq-heading" className="space-y-4">
        <h2 id="faq-heading" className="text-2xl font-bold text-white">
          Frequently Asked Questions
        </h2>
        <div className="space-y-3">
          {PLATFORM_FAQS.map((faq) => (
            <div
              key={faq.question}
              className="glass-panel p-6 rounded-2xl border border-white/10"
            >
              <h3 className="text-base font-bold text-white mb-2">
                {faq.question}
              </h3>
              <p className="text-sm text-on-surface-variant leading-relaxed">
                {faq.answer}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="glass-panel p-6 sm:p-8 rounded-2xl border border-white/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-white">
            Explore the AlloySphere Ecosystem
          </h2>
          <p className="text-sm text-on-surface-variant">
            Browse public startups, open roles, or reach out to our support team.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link
            href="/discover"
            className="px-5 py-2.5 bg-primary text-on-primary rounded-xl text-sm font-semibold hover:bg-primary/90 transition-colors"
          >
            Discover Startups
          </Link>
          <Link
            href="/contact"
            className="px-5 py-2.5 bg-white/5 border border-white/10 text-white rounded-xl text-sm font-semibold hover:bg-white/10 transition-colors"
          >
            Contact Us
          </Link>
        </div>
      </section>
    </div>
  );
}
