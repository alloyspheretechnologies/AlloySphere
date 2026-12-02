import type { Metadata } from "next";
import { NOINDEX_ROBOTS } from "@/lib/seo/config";

export const metadata: Metadata = {
  title: "Choose Your Role",
  description: "Select Founder, Talent, or Investor to join AlloySphere.",
  robots: NOINDEX_ROBOTS,
};

export default function RoleSelectionLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
