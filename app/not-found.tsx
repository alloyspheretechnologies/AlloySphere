import Link from "next/link";
import type { Metadata } from "next";
import { PublicNavbar, PublicFooter } from "@/components/layout/public-shell";
import { NOINDEX_ROBOTS } from "@/lib/seo/config";

export const metadata: Metadata = {
  title: "Page Not Found",
  description: "The requested page could not be found on AlloySphere.",
  robots: NOINDEX_ROBOTS,
};

export default function NotFound() {
  return (
    <div className="min-h-screen bg-black text-foreground flex flex-col">
      <PublicNavbar />
      <main className="flex-1 flex flex-col items-center justify-center px-6 py-24 text-center">
        <span
          aria-hidden="true"
          className="material-symbols-outlined text-6xl text-on-surface-variant mb-4"
        >
          explore_off
        </span>
        <h1 className="text-3xl sm:text-4xl font-bold text-white mb-3">
          Page Not Found
        </h1>
        <p className="text-sm sm:text-base text-on-surface-variant max-w-md mb-8">
          The startup profile, opportunity, or page you requested does not exist
          or is not publicly accessible.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/"
            className="px-6 py-2.5 bg-primary text-on-primary rounded-xl text-sm font-semibold hover:bg-primary/90 transition-all"
          >
            Back to Home
          </Link>
          <Link
            href="/discover"
            className="px-6 py-2.5 glass-panel border border-white/15 text-white rounded-xl text-sm font-semibold hover:bg-white/10 transition-all"
          >
            Discover Startups
          </Link>
          <Link
            href="/opportunities"
            className="px-6 py-2.5 glass-panel border border-white/15 text-white rounded-xl text-sm font-semibold hover:bg-white/10 transition-all"
          >
            Browse Opportunities
          </Link>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
