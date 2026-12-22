"use client";

import { useEffect, useRef } from "react";

const EVENT = "alloysphere:activity";
/** Coming back to the tab reloads at most this often. */
const FOCUS_GAP_MS = 10_000;

/** Tells open pages that someone else did something that concerns this person. */
export function announceActivity() {
  window.dispatchEvent(new Event(EVENT));
}

/**
 * Keeps a page in step with the other side: runs `refresh` when a notification
 * arrives (an application, a reply, a pitch answer) and when the person comes
 * back to the tab, because phones drop the live connection in the background.
 */
export function useLiveRefresh(refresh: () => unknown) {
  const ref = useRef(refresh);
  useEffect(() => {
    ref.current = refresh;
  }, [refresh]);

  useEffect(() => {
    let last = Date.now();
    const run = () => {
      last = Date.now();
      void ref.current();
    };
    const onVisible = () => {
      if (document.visibilityState === "visible" && Date.now() - last > FOCUS_GAP_MS) run();
    };
    window.addEventListener(EVENT, run);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener(EVENT, run);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);
}
