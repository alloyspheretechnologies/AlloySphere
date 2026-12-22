"use client";

import type { PointerEvent, ReactNode } from "react";

/**
 * Leans its `[data-tilt]` children towards the mouse. It writes two CSS
 * variables, so nothing re-renders. Touch screens and reduced motion skip it.
 */
export function Tilt({ children, className = "" }: { children: ReactNode; className?: string }) {
  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse") return;
    const box = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--tx", String(((e.clientX - box.left) / box.width) * 2 - 1));
    e.currentTarget.style.setProperty("--ty", String(((e.clientY - box.top) / box.height) * 2 - 1));
  };
  const leave = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.style.removeProperty("--tx");
    e.currentTarget.style.removeProperty("--ty");
  };
  return (
    <div onPointerMove={move} onPointerLeave={leave} className={`tilt ${className}`}>
      {children}
    </div>
  );
}
