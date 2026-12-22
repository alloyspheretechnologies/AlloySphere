"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { NavIconName } from "@/lib/navigation";
import { NavIcon } from "./nav-icon";
import { Face, type NavProfile } from "./nav-parts";
import styles from "./nav.module.css";

type Tab = { icon: NavIconName; label: string; href: string; also?: string };

const ROLE_TABS: Record<string, Tab[]> = {
  founder: [
    // A founder's startup is its page and its workspace, so both light up the same icon.
    { icon: "startup", label: "Startup", href: "/workspace", also: "/startup" },
    { icon: "pitches", label: "Investor requests", href: "/pitch-requests" },
  ],
  investor: [
    { icon: "explore", label: "Deal flow", href: "/discover" },
    { icon: "pitches", label: "Pitches and intros", href: "/pitch-requests" },
  ],
  talent: [
    { icon: "roles", label: "Open roles", href: "/jobs" },
    { icon: "applications", label: "Applications", href: "/applications" },
  ],
};

/** Phone and tablet navigation. The full menu is behind the menu button at the top. */
export function MobileBottomNav({ profile }: { profile: NavProfile | null }) {
  const pathname = usePathname();
  const under = (href?: string) => !!href && (pathname === href || pathname.startsWith(`${href}/`));
  const tabs: Tab[] = [
    { icon: "home", label: "Home", href: "/home" },
    ...(ROLE_TABS[profile?.role ?? ""] ?? ROLE_TABS.talent),
    { icon: "messages", label: "Messages", href: "/messages" },
  ];

  return (
    <nav aria-label="Quick navigation" className={styles.bar}>
      {tabs.map((tab) => {
        const here = under(tab.href) || under(tab.also);
        return (
          <Link key={tab.href} href={tab.href} aria-label={tab.label} aria-current={here ? "page" : undefined} className={styles.tab}>
            <NavIcon name={tab.icon} solid={here} size={27} />
          </Link>
        );
      })}
      <Link href="/profile" aria-label="Your profile" aria-current={pathname === "/profile" ? "page" : undefined} className={styles.tab}>
        <Face profile={profile} />
      </Link>
    </nav>
  );
}
