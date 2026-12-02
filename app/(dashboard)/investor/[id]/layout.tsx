import type { Metadata } from "next";
import { NOINDEX_ROBOTS } from "@/lib/seo/config";

export const metadata: Metadata = {
  title: "Investor Profile",
  robots: NOINDEX_ROBOTS,
};

export default function PrivateRouteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
