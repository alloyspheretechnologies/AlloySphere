"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NavArt } from "@/components/alloy/art";
import { NavAvatar, type NavProfile } from "./nav-avatar";
import styles from "./nav.module.css";

const ROLE_TABS = {
  founder: [
    // A founder's startup is its page and its workspace, so both light up the same icon.
    { icon: "rocket_launch", label: "My startup", href: "/startup", also: "/workspace" },
    { icon: "handshake", label: "Investor requests", href: "/pitch-requests" },
  ],
  investor: [
    { icon: "explore", label: "Deal flow", href: "/discover" },
    { icon: "handshake", label: "Pitches and intros", href: "/pitch-requests" },
  ],
  talent: [
    { icon: "work", label: "Open roles", href: "/jobs" },
    { icon: "description", label: "My applications", href: "/applications" },
  ],
};

/**
 * Phone navigation: a slim bar of icons on the bottom edge, ending in your own
 * picture. The full menu is behind the menu button at the top.
 */
export function MobileBottomNav({ role, profile }: { role: string | null; profile: NavProfile | null }) {
  const pathname = usePathname();
  const under = (href?: string) => !!href && (pathname === href || pathname.startsWith(`${href}/`));

  const tabs: { icon: string; label: string; href: string; also?: string }[] = [
    { icon: "home", label: "Home", href: "/home" },
    ...(ROLE_TABS[role as keyof typeof ROLE_TABS] ?? ROLE_TABS.talent),
    { icon: "chat", label: "Messages", href: "/messages" },
  ];

  return (
    <nav aria-label="Quick navigation" className={styles.bar}>
      {tabs.map((tab) => (
        <Link
          key={tab.href}
          href={tab.href}
          aria-label={tab.label}
          aria-current={under(tab.href) || under(tab.also) ? "page" : undefined}
          className={styles.tab}
        >
          <NavArt symbol={tab.icon} size={32} className={styles.icon} />
        </Link>
      ))}
      <Link href="/profile" aria-label="Your profile" aria-current={pathname === "/profile" ? "page" : undefined} className={styles.tab}>
        <NavAvatar profile={profile} />
      </Link>
    </nav>
  );
}
