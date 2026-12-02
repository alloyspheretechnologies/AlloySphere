import type { Metadata } from "next";
import { NOINDEX_ROBOTS } from "@/lib/seo/config";

export const metadata: Metadata = {
  title: "Member Profile",
  description: "View member profile details on AlloySphere.",
  robots: NOINDEX_ROBOTS,
};

export default function MemberProfileLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
