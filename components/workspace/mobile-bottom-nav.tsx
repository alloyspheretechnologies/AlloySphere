"use client";

import type { CSSProperties } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { NavArt } from "@/components/alloy/art";
import styles from "./nav-3d.module.css";

/** Phone navigation: the four places people go most, and the full menu. */
export function MobileBottomNav({ role, onMore }: { role: string | null; onMore?: () => void }) {
  const pathname = usePathname();

  const items = [
    { icon: "home", label: "Home", href: "/home" },
    role === "founder"
      ? { icon: "rocket_launch", label: "Startup", href: "/startup" }
      : role === "investor"
        ? { icon: "explore", label: "Startups", href: "/discover" }
        : { icon: "work", label: "Jobs", href: "/jobs" },
    role === "founder" || role === "investor"
      ? { icon: "handshake", label: "Pitches", href: "/pitch-requests" }
      : { icon: "description", label: "Applied", href: "/applications" },
    { icon: "chat", label: "Messages", href: "/messages" },
  ];
  const active = items.findIndex((item) => pathname === item.href || pathname.startsWith(`${item.href}/`));

  return (
    <nav aria-label="Quick navigation" className={`md:hidden ${styles.dock}`}>
      <div className={styles.dockGrid}>
        {active >= 0 && <span aria-hidden="true" className={styles.dockKey} style={{ "--i": active } as CSSProperties} />}
        {items.map((item, i) => (
          <Link key={item.href} href={item.href} aria-current={i === active ? "page" : undefined} className={styles.dockItem}>
            <NavArt symbol={item.icon} size={30} />
            {item.label}
          </Link>
        ))}
        <button
          type="button"
          id="mobile-drawer-trigger"
          onClick={onMore ?? (() => window.dispatchEvent(new CustomEvent("open-mobile-drawer")))}
          className={styles.dockItem}
        >
          <NavArt symbol="grid_view" size={30} />
          More
        </button>
      </div>
    </nav>
  );
}
