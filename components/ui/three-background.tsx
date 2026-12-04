"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

const ThreeBackgroundCanvas = dynamic(
  () => import("./three-background-canvas"),
  { ssr: false }
);

/**
 * Defers heavy WebGL Three.js initialization until after first paint / idle
 * and respects prefers-reduced-motion so LCP and INP stay fast.
 */
export function ThreeBackground() {
  const [shouldRender, setShouldRender] = useState(false);

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    if (prefersReducedMotion) return;

    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };

    if (typeof win.requestIdleCallback === "function") {
      const id = win.requestIdleCallback(() => setShouldRender(true), {
        timeout: 1200,
      });
      return () => win.cancelIdleCallback?.(id);
    }

    const timer = setTimeout(() => setShouldRender(true), 250);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-[-1] pointer-events-none bg-background"
    >
      {shouldRender && <ThreeBackgroundCanvas />}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_transparent_20%,_#141619_100%)]" />
    </div>
  );
}
