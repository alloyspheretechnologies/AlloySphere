import type { Metadata } from "next";
import { NOINDEX_ROBOTS } from "@/lib/seo/config";

export const metadata: Metadata = {
  title: "AI Assistant",
  robots: NOINDEX_ROBOTS,
};

export default function AssistantLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
