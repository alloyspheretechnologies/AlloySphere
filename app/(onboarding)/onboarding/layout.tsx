import type { Metadata } from "next";
import { NOINDEX_ROBOTS } from "@/lib/seo/config";

export const metadata: Metadata = {
  title: "Complete Your Profile",
  description: "Finish setting up your AlloySphere account.",
  robots: NOINDEX_ROBOTS,
};

export default function OnboardingStepLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
