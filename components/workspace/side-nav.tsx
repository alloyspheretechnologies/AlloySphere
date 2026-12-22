"use client";

import { usePathname } from "next/navigation";
import { getNavSections, isNavItemActive } from "@/lib/navigation";
import { NavRail } from "./nav-rail";
import type { NavProfile } from "./nav-avatar";

export function SideNav({ profile }: { profile: (NavProfile & { role?: string | null }) | null }) {
  const pathname = usePathname();
  const sections = getNavSections(profile?.role ?? null);
  const hrefs = [...sections.flatMap((s) => s.items.map((i) => i.href)), "/profile", "/settings"];
  return (
    <NavRail
      label="Sidebar navigation"
      sections={sections}
      activeHref={hrefs.find((href) => isNavItemActive(pathname, href))}
      profile={profile}
      settings
    />
  );
}
