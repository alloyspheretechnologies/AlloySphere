"use client";

import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import Link from "next/link";
import { NavArt } from "@/components/alloy/art";
import { NavAvatar, type NavProfile } from "./nav-avatar";
import type { NavSection } from "@/lib/navigation";
import styles from "./nav.module.css";

/** Desktop and tablet navigation. Tablets get icons only, with the names as tooltips. */
export function NavRail({
  label,
  sections,
  activeHref,
  profile,
  settings = false,
}: {
  label: string;
  sections: NavSection[];
  activeHref: string | undefined;
  profile: NavProfile | null;
  /** Show account settings under the profile. The workspace has its own settings page instead. */
  settings?: boolean;
}) {
  const list = useRef<HTMLDivElement>(null);
  const [key, setKey] = useState<{ y: number; h: number; slide: boolean } | null>(null);
  const lastHref = useRef(activeHref);
  const shape = sections.map((s) => s.items.length).join();

  useLayoutEffect(() => {
    const box = list.current;
    if (!box) return;
    // Slide only when the page changes. When the list itself moves (first load, role
    // arriving, resize) the key has to stay under its item.
    const place = (slide: boolean) => {
      const item = box.querySelector<HTMLElement>('[aria-current="page"]');
      setKey(item ? { y: item.offsetTop, h: item.offsetHeight, slide } : null);
    };
    place(lastHref.current !== undefined && lastHref.current !== activeHref);
    lastHref.current = activeHref;
    const item = box.querySelector<HTMLElement>('[aria-current="page"]');
    if (item && (item.offsetTop < box.scrollTop || item.offsetTop + item.offsetHeight > box.scrollTop + box.clientHeight)) {
      box.scrollTop = item.offsetTop - box.clientHeight / 2;
    }
    let first = true;
    const watch = new ResizeObserver(() => {
      if (!first) place(false);
      first = false;
    });
    watch.observe(box);
    return () => watch.disconnect();
  }, [activeHref, shape]);

  return (
    <aside className={styles.rail}>
      <nav aria-label={label} ref={list} data-placed={key ? "" : undefined} className={styles.scroll}>
        {key && <span aria-hidden="true" data-slide={key.slide ? "" : undefined} className={styles.key} style={{ "--y": `${key.y}px`, "--h": `${key.h}px` } as CSSProperties} />}
        {sections.map((section, i) => (
          <div key={section.title}>
            {i > 0 && <div className={styles.gap} />}
            {section.title && <p className={styles.title}>{section.title}</p>}
            {section.items.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                title={item.label}
                aria-current={item.href === activeHref ? "page" : undefined}
                className={styles.item}
              >
                <NavArt symbol={item.icon} size={28} className={styles.icon} />
                <span className={styles.label}>{item.label}</span>
              </Link>
            ))}
          </div>
        ))}
      </nav>
      <div className={styles.foot}>
        <Link href="/profile" title="Profile" aria-current={activeHref === "/profile" ? "page" : undefined} className={styles.item}>
          <NavAvatar profile={profile} />
          <span className={styles.label}>Profile</span>
        </Link>
        {settings && (
          <Link href="/settings" title="Settings" aria-current={activeHref === "/settings" ? "page" : undefined} className={styles.item}>
            <NavArt symbol="settings" size={28} className={styles.icon} />
            <span className={styles.label}>Settings</span>
          </Link>
        )}
      </div>
    </aside>
  );
}
