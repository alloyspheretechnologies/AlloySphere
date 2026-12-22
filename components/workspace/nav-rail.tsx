"use client";

import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import { NavArt } from "@/components/alloy/art";
import type { NavSection } from "@/lib/navigation";
import styles from "./nav-3d.module.css";

/** Desktop and tablet navigation. Tablets get icons only, with the names as tooltips. */
export function NavRail({
  label,
  sections,
  activeHref,
  header,
}: {
  label: string;
  sections: NavSection[];
  activeHref: string | undefined;
  header?: ReactNode;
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
      {header}
      <nav aria-label={label} ref={list} data-placed={key ? "" : undefined} className={styles.scroll}>
        {key && <span aria-hidden="true" data-slide={key.slide ? "" : undefined} className={styles.key} style={{ "--y": `${key.y}px`, "--h": `${key.h}px` } as CSSProperties} />}
        {sections.map((section) => (
          <div key={section.title}>
            <div className={styles.gap} />
            {section.title && <p className={styles.title}>{section.title}</p>}
            {section.items.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                title={item.label}
                aria-current={item.href === activeHref ? "page" : undefined}
                className={styles.item}
              >
                <NavArt symbol={item.icon} size={30} className={styles.icon} />
                <span className={styles.label}>{item.label}</span>
              </Link>
            ))}
          </div>
        ))}
      </nav>
    </aside>
  );
}
