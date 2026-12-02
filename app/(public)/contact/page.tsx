import type { Metadata } from "next";
import Link from "next/link";
import { createPageMetadata } from "@/lib/seo/config";
import { buildWebPageSchema } from "@/lib/seo/jsonld";
import { JsonLd } from "@/components/seo/json-ld";
import { Breadcrumbs } from "@/components/seo/breadcrumbs";

export const metadata: Metadata = createPageMetadata({
  title: "Contact & Support",
  description:
    "Reach the AlloySphere team for platform support, partnership inquiries, account assistance, or security reporting.",
  path: "/contact",
  keywords: [
    "Contact AlloySphere",
    "AlloySphere support",
    "startup platform help",
  ],
});

export default function ContactPage() {
  return (
    <div className="w-full max-w-[960px] mx-auto animate-in fade-in space-y-8">
      <JsonLd
        data={buildWebPageSchema({
          title: "Contact & Support | AlloySphere",
          description:
            "Contact channels and support information for AlloySphere.",
          path: "/contact",
          type: "ContactPage",
        })}
      />

      <Breadcrumbs
        items={[
          { name: "Home", path: "/" },
          { name: "Contact", path: "/contact" },
        ]}
      />

      <header className="glass-panel p-8 sm:p-10 rounded-3xl border border-white/10">
        <span className="text-xs uppercase tracking-wider text-on-surface-variant font-semibold">
          Contact &amp; Support
        </span>
        <h1 className="text-3xl sm:text-4xl font-bold text-white mt-2 mb-4">
          Get in Touch with AlloySphere
        </h1>
        <p className="text-base text-on-surface-variant leading-relaxed max-w-2xl">
          Have questions about listing your startup, finding builder
          opportunities, managing workspace access, or reporting a technical
          issue? Reach out directly using the channels below.
        </p>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <section className="glass-panel p-6 rounded-2xl border border-white/10 space-y-3">
          <h2 className="text-lg font-bold text-white">General &amp; Account Support</h2>
          <p className="text-sm text-on-surface-variant leading-relaxed">
            For onboarding assistance, profile visibility questions, or startup
            listing inquiries:
          </p>
          <a
            href="mailto:support@alloysphere.online"
            className="inline-flex items-center gap-2 text-sm font-semibold text-white hover:underline"
          >
            <span aria-hidden="true" className="material-symbols-outlined text-[18px]">
              mail
            </span>
            support@alloysphere.online
          </a>
        </section>

        <section className="glass-panel p-6 rounded-2xl border border-white/10 space-y-3">
          <h2 className="text-lg font-bold text-white">Security &amp; Privacy</h2>
          <p className="text-sm text-on-surface-variant leading-relaxed">
            To report a vulnerability, privacy concern, or unauthorized listing,
            contact our security desk with reproduction details:
          </p>
          <a
            href="mailto:security@alloysphere.online"
            className="inline-flex items-center gap-2 text-sm font-semibold text-white hover:underline"
          >
            <span aria-hidden="true" className="material-symbols-outlined text-[18px]">
              shield
            </span>
            security@alloysphere.online
          </a>
        </section>
      </div>

      <section className="glass-panel p-6 sm:p-8 rounded-2xl border border-white/10 space-y-4">
        <h2 className="text-lg font-bold text-white">Helpful Resources</h2>
        <div className="flex flex-wrap gap-3">
          <Link
            href="/about"
            className="px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-sm text-white hover:bg-white/10 transition-colors"
          >
            About AlloySphere
          </Link>
          <Link
            href="/discover"
            className="px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-sm text-white hover:bg-white/10 transition-colors"
          >
            Discover Startups
          </Link>
          <Link
            href="/opportunities"
            className="px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-sm text-white hover:bg-white/10 transition-colors"
          >
            Open Opportunities
          </Link>
          <Link
            href="/insights"
            className="px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-sm text-white hover:bg-white/10 transition-colors"
          >
            Read Insights
          </Link>
        </div>
      </section>
    </div>
  );
}
