import type { ReactNode } from "react";
import Link from "next/link";
import { BrandMark } from "@/components/layout/brand-mark";
import { getNavGroups } from "@/lib/navigation";
import { MobileBottomNav } from "./mobile-bottom-nav";
import { MobileDrawer } from "./mobile-drawer";
import { NavList, NavYou, type NavProfile } from "./nav-parts";
import { TopNav } from "./top-nav";
import styles from "./nav.module.css";

/** Frame of every signed-in page: graphite navigation around a light page. */
export function AppShell({ profile, manages = false, children }: { profile: NavProfile | null; manages?: boolean; children: ReactNode }) {
  // No list until we know who this is, so nobody sees another role's menu flash by.
  const groups = profile ? getNavGroups(profile.role, manages) : [];
  return (
    <div className="min-h-screen bg-graphite">
      <aside className={styles.side}>
        <Link href="/home" className={styles.brand}>
          <BrandMark className="h-6 w-6 text-sunshine" />
          AlloySphere
        </Link>
        <NavList label="Main navigation" groups={groups} className={styles.list} />
        <NavYou profile={profile} />
      </aside>
      <div className="theme-cloud min-h-screen min-[68.75rem]:ml-64">
        <TopNav />
        <main className="ruled mx-auto max-w-[1240px] px-3 pb-24 pt-2 sm:px-6 min-[68.75rem]:px-10 min-[68.75rem]:pb-16">{children}</main>
      </div>
      <MobileBottomNav profile={profile} />
      <MobileDrawer profile={profile} groups={groups} />
    </div>
  );
}
