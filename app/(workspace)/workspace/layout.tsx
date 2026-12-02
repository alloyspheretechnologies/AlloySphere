import type { Metadata } from "next";
import { NOINDEX_ROBOTS } from "@/lib/seo/config";

export const metadata: Metadata = {
  title: "Workspace",
  description: "Private startup execution workspace.",
  robots: NOINDEX_ROBOTS,
};

export default function WorkspaceInnerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // No nav here — the outer (workspace) group layout handles TopNav + Sidebar.
  // This layout enforces noindex metadata for all /workspace/* routes.
  return <>{children}</>;
}
