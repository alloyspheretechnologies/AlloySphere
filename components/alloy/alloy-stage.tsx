"use client";

import { useCallback, useRef, useState } from "react";
import Image from "next/image";
import { AlloyCanvas, type AlloyStatus } from "./alloy-canvas";
import type { AlloyPose } from "./alloy-engine";

const BASE: AlloyPose = { x: 0, y: 0.02, size: 0.7, rx: 0.3, ry: -0.9, rz: -0.3, open: [0.16, 0.16, 0.16], filings: 0.7, shadow: 0.6 };

const STILLS = ["founders", "talent", "investors"] as const;

/**
 * A small standalone sphere for pages other than the landing page.
 * `className` must position the box (relative or absolute) and give it a size.
 * `focus` slides one piece out: 0 founders, 1 talent, 2 investors.
 * `joined` (0 to 1) says how far the focused piece has slotted back in.
 */
export function AlloyStage({
  focus = null,
  joined = 0,
  className = "relative",
}: {
  focus?: 0 | 1 | 2 | null;
  joined?: number;
  className?: string;
}) {
  const [status, setStatus] = useState<AlloyStatus>("loading");
  const focusRef = useRef(focus);
  // The render loop reads this between frames, so it must not restart the scene.
  // eslint-disable-next-line react-hooks/refs
  focusRef.current = focus;
  const joinedRef = useRef(joined);
  // eslint-disable-next-line react-hooks/refs
  joinedRef.current = joined;

  const getPose = useCallback((): AlloyPose => {
    const f = focusRef.current;
    if (f === null) return BASE;
    const open: AlloyPose["open"] = [0.05, 0.05, 0.05];
    open[f] = 0.05 + 0.55 * (1 - joinedRef.current);
    return { ...BASE, size: 0.62 + 0.14 * joinedRef.current, open, ry: (f * 2 * Math.PI) / 3 - Math.PI / 2 + 0.42, rx: 0.14, rz: -0.18 };
  }, []);

  return (
    <div className={className} aria-hidden="true">
      <Image
        src={`/alloy/${status === "static" && focus !== null && joined < 1 ? STILLS[focus] : "hero"}.webp`}
        alt=""
        fill
        sizes="(max-width: 768px) 80vw, 40vw"
        className={`alloy-float object-contain p-[6%] transition-opacity duration-500 ${status === "live" ? "opacity-0" : ""}`}
      />
      <AlloyCanvas getPose={getPose} onStatus={setStatus} className="absolute inset-0 h-full w-full" />
    </div>
  );
}
