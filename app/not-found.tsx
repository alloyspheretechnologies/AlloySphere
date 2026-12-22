import type { Metadata } from "next";
import { PublicNavbar, PublicFooter } from "@/components/layout/public-shell";
import { Missing } from "@/components/shared/missing";
import { NOINDEX_ROBOTS } from "@/lib/seo/config";

export const metadata: Metadata = {
  title: "Page Not Found",
  description: "The requested page could not be found on AlloySphere.",
  robots: NOINDEX_ROBOTS,
};

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col bg-graphite text-cloud">
      <PublicNavbar />
      <main className="flex flex-1 items-center">
        <Missing />
      </main>
      <PublicFooter />
    </div>
  );
}
