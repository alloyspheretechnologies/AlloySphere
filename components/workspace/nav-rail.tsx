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
  const [key, setKey] = useState<{ y: number; h: number } | null>(null);
  const shape = sections.map((s) => s.items.length).join();

  useLayoutEffect(() => {
    const box = list.current;
    if (!box) return;
    const place = () => {
      const item = box.querySelector<HTMLElement>('[aria-current="page"]');
      setKey(item ? { y: item.offsetTop, h: item.offsetHeight } : null);
    };
    place();
    const item = box.querySelector<HTMLElement>('[aria-current="page"]');
    if (item && (item.offsetTop < box.scrollTop || item.offsetTop + item.offsetHeight > box.scrollTop + box.clientHeight)) {
      box.scrollTop = item.offsetTop - box.clientHeight / 2;
    }
    const watch = new ResizeObserver(place);
    watch.observe(box);
    return () => watch.disconnect();
  }, [activeHref, shape]);

  return (
    <aside className={styles.rail}>
      {header}
      <nav aria-label={label} ref={list} className={styles.scroll}>
        {key && <span aria-hidden="true" className={styles.key} style={{ "--y": `${key.y}px`, "--h": `${key.h}px` } as CSSProperties} />}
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
