"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { OptimizedImage } from "@/components/shared/optimized-image";
import { isNavItemActive, type NavGroup } from "@/lib/navigation";
import { NavIcon } from "./nav-icon";
import styles from "./nav.module.css";

export interface NavProfile {
  name?: string | null;
  avatar_url?: string | null;
  role?: string | null;
}

/** The signed-in person's picture, or their initials. */
export function Face({ profile }: { profile: NavProfile | null }) {
  return (
    <span aria-hidden="true" className={styles.face}>
      {profile?.avatar_url ? (
        <OptimizedImage src={profile.avatar_url} alt="" width={34} height={34} className="h-full w-full object-cover" />
      ) : (
        (profile?.name || "").substring(0, 2).toUpperCase()
      )}
    </span>
  );
}

/** The list of places. One group is open at a time, starting with the one you are in. */
export function NavList({ label, groups, className }: { label: string; groups: NavGroup[]; className?: string }) {
  const pathname = usePathname();
  const current = groups.find((g) => (g.pages ?? [g]).some((p) => isNavItemActive(pathname, p.href)))?.label ?? null;
  // What the person opened or closed by hand counts only until they change page.
  const [choice, setChoice] = useState<{ at: string; open: string | null } | null>(null);
  const open = choice?.at === pathname ? choice.open : current;

  return (
    <nav aria-label={label} className={className}>
      {groups.map((g) => {
        const here = g.label === current;
        if (!g.pages) {
          return (
            <Link key={g.label} href={g.href} aria-current={here ? "page" : undefined} className={`${styles.place} ${here ? styles.here : ""}`}>
              <NavIcon name={g.icon} solid={here} />
              {g.label}
            </Link>
          );
        }
        const isOpen = open === g.label;
        const id = `nav-${g.icon}-${label.replace(/\W+/g, "-").toLowerCase()}`;
        return (
          <div key={g.label}>
            <button
              type="button"
              aria-expanded={isOpen}
              aria-controls={id}
              onClick={() => setChoice({ at: pathname, open: isOpen ? null : g.label })}
              className={`${styles.place} ${here ? styles.here : ""}`}
            >
              <NavIcon name={g.icon} solid={here} />
              {g.label}
              <svg viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={styles.turn}>
                <path d="m4.5 7 4.5 4.5L13.5 7" />
              </svg>
            </button>
            <div id={id} className={styles.fold} data-open={isOpen ? "" : undefined}>
              <div className={styles.pages}>
                {g.pages.map((p) => (
                  <Link key={p.href} href={p.href} aria-current={isNavItemActive(pathname, p.href) ? "page" : undefined} className={styles.page}>
                    {p.label}
                  </Link>
                ))}
              </div>
            </div>
          </div>
        );
      })}
    </nav>
  );
}

export function NavYou({ profile }: { profile: NavProfile | null }) {
  const pathname = usePathname();
  return (
    <div className={styles.you}>
      <Link href="/profile" aria-current={pathname === "/profile" ? "page" : undefined} className={styles.me}>
        <Face profile={profile} />
        <span className={styles.name}>
          {profile?.name || "Your profile"}
          <span className={styles.role}>{profile?.role ? profile.role.charAt(0).toUpperCase() + profile.role.slice(1).replace("_", " ") : ""}</span>
        </span>
      </Link>
      <Link href="/settings" aria-label="Settings" title="Settings" aria-current={isNavItemActive(pathname, "/settings") ? "page" : undefined} className={styles.gear}>
        <NavIcon name="settings" size={22} />
      </Link>
    </div>
  );
}
