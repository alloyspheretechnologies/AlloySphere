"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { profileService } from "@/lib/services/profile.service";
import { getNavSections, isNavItemActive } from "@/lib/navigation";
import { NavRail } from "./nav-rail";

const YOU = {
  title: "You",
  items: [
    { icon: "person", label: "Profile", href: "/profile" },
    { icon: "settings", label: "Settings", href: "/settings" },
  ],
};

export function SideNav() {
  const pathname = usePathname();
  const [role, setRole] = useState<string | null>(null);

  useEffect(() => {
    profileService.getCurrentProfile().then(({ data }) => {
      if (data) setRole(data.role || null);
    });
  }, []);

  const sections = [...getNavSections(role), YOU];
  const active = sections.flatMap((s) => s.items).find((item) => isNavItemActive(pathname, item.href));
  return <NavRail label="Sidebar navigation" sections={sections} activeHref={active?.href} />;
}
