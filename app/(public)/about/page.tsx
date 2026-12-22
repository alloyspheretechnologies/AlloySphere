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
import { AlloyStage } from "@/components/alloy/alloy-stage";
import { Faq } from "@/components/layout/faq";
import { PageHeader, outlineButton, primaryButton } from "@/components/layout/page-header";

export const metadata: Metadata = createPageMetadata({
  title: "About AlloySphere: where young startups find their people",
  description:
    "AlloySphere is where early-stage founders show their progress, hire their first team and meet investors. Who we are, how it works and what stays private.",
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

const SIDES = [
  {
    who: "Founders",
    colour: "#ffd23f",
    body: "Publish a startup profile and post progress as it happens. List roles, review applicants, and run the team from a private workspace.",
  },
  {
    who: "Talent",
    colour: "#ffffff",
    body: "Find startups by stage and sector, see what each role really involves, and apply straight to the founding team.",
  },
  {
    who: "Investors",
    colour: "#1c1e22",
    body: "Follow startups through their updates and milestones, then ask for a pitch or data room access when the evidence is there.",
  },
];

export default function AboutPage() {
  return (
    <div className="w-full max-w-[74rem] mx-auto">
      <JsonLd data={buildOrganizationSchema()} />
      <JsonLd
        data={buildWebPageSchema({
          title: "About AlloySphere: where young startups find their people",
          description:
            "Who runs AlloySphere, how it works for founders, talent and investors, and what stays private.",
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

      <PageHeader
        title="Where young startups find their people"
        lead="An alloy is stronger than the metals that go into it. AlloySphere brings founders, talent and investors into one place, so a startup can show its progress, build its team and meet investors without five different tools."
      />

      <section
        aria-labelledby="story"
        className="grid overflow-hidden rounded-3xl bg-sunshine text-graphite md:grid-cols-[1.15fr_1fr]"
      >
        <div className="p-7 sm:p-10 lg:p-14">
          <h2 id="story" className="text-3xl font-bold sm:text-4xl">
            It started with 500 phone calls
          </h2>
          <p className="mt-5 max-w-[34rem] text-lg leading-relaxed">
            Our founder sent 100 emails and made 500 calls to get a startup noticed, and heard almost nothing back. The work
            was real, but nobody could see it. AlloySphere is built so that the work is the first thing people see.
          </p>
          <p className="mt-4 max-w-[34rem] text-lg leading-relaxed">
            We make introductions. We don&apos;t promise funding or jobs.
          </p>
        </div>
        <div className="relative min-h-72">
          <AlloyStage className="absolute inset-0" />
        </div>
      </section>

      <section aria-labelledby="how-it-works" className="mt-20">
        <h2 id="how-it-works" className="text-3xl font-bold sm:text-4xl">
          What each side does here
        </h2>
        <dl className="mt-8 border-b border-white/20">
          {SIDES.map((side) => (
            <div key={side.who} className="grid gap-2 border-t border-white/20 py-6 md:grid-cols-[14rem_1fr] md:gap-10">
              <dt className="flex items-center gap-3 text-xl font-semibold">
                <span aria-hidden="true" className="h-4 w-4 rounded-full border border-graphite/40" style={{ background: side.colour }} />
                {side.who}
              </dt>
              <dd className="max-w-[44rem] text-lg leading-relaxed text-on-surface-variant">{side.body}</dd>
            </div>
          ))}
        </dl>
      </section>

      <div className="mt-20 grid gap-12 md:grid-cols-2 lg:gap-20">
        <section aria-labelledby="trust-privacy">
          <h2 id="trust-privacy" className="text-2xl font-bold sm:text-3xl">
            What stays private
          </h2>
          <p className="mt-4 text-lg leading-relaxed text-on-surface-variant">
            Startup pages and open roles are public, so people can find you. Workspaces, messages, pitch requests, data rooms and
            private profiles are only for the people you let in. That is enforced on our servers and in the database, not just
            hidden on the page.
          </p>
        </section>

        <section aria-labelledby="company-info">
          <h2 id="company-info" className="text-2xl font-bold sm:text-3xl">
            The company
          </h2>
          <p className="mb-5 mt-4 text-lg leading-relaxed text-on-surface-variant">
            AlloySphere is built and run by {COMPANY.legalName}, a private limited company incorporated in {COMPANY.country}.
          </p>
          <CompanyDetails className="text-on-surface-variant" />
          <p className="mt-5 text-on-surface-variant">
            Read our{" "}
            <Link href="/terms" className="font-semibold text-white underline underline-offset-4">
              Terms of Service
            </Link>{" "}
            and{" "}
            <Link href="/privacy" className="font-semibold text-white underline underline-offset-4">
              Privacy Policy
            </Link>
            .
          </p>
        </section>
      </div>

      <section aria-labelledby="faq-heading" className="mt-20">
        <h2 id="faq-heading" className="text-2xl font-bold sm:text-3xl">
          Common questions
        </h2>
        <Faq items={PLATFORM_FAQS} />
      </section>

      <div className="mt-14 flex flex-wrap gap-3">
        <Link href="/discover" className={primaryButton}>
          Browse startups
        </Link>
        <Link href="/contact" className={outlineButton}>
          Contact us
        </Link>
      </div>
    </div>
  );
}
