"use client";

import { useEffect } from "react";
import "aos/dist/aos.css";

export function AOSProvider() {
  useEffect(() => {
    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    if (prefersReducedMotion) return;

    let mounted = true;
    import("aos").then(({ default: AOS }) => {
      if (!mounted) return;
      AOS.init({
        duration: 800,
        once: true,
        easing: "ease-out-cubic",
      });
    });

    return () => {
      mounted = false;
    };
  }, []);

  return null;
}
