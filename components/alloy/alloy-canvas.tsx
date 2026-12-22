"use client";

import { useEffect, useRef } from "react";
import type { AlloyEngine, AlloyPose } from "./alloy-engine";

export type AlloyStatus = "loading" | "live" | "static";

/**
 * Decides whether this device should run the live 3D scene. Everyone else gets
 * the still images, which the page renders first in every case.
 * `?3d=on` and `?3d=off` override the check, for testing on a given device.
 */
function deviceTier(): "full" | "lite" | "static" {
  const forced = new URLSearchParams(window.location.search).get("3d");
  if (forced === "off") return "static";
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  if (forced !== "on") {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return "static";
    if (nav.connection?.saveData) return "static";
    if ((nav.deviceMemory ?? 8) < 3 || (nav.hardwareConcurrency ?? 8) < 4) return "static";
  }
  const probe = document.createElement("canvas").getContext("webgl2");
  if (!probe) return "static";
  const info = probe.getExtension("WEBGL_debug_renderer_info");
  const gpu = info ? String(probe.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "";
  probe.getExtension("WEBGL_lose_context")?.loseContext();
  if (forced !== "on" && /swiftshader|llvmpipe|software|basic render/i.test(gpu)) return "static";
  return window.matchMedia("(pointer: coarse), (max-width: 900px)").matches ? "lite" : "full";
}

interface AlloyCanvasProps {
  /** Called every frame. Must be stable, or the scene restarts. */
  getPose: () => AlloyPose;
  onStatus?: (status: AlloyStatus) => void;
  paused?: boolean;
  className?: string;
}

export function AlloyCanvas({ getPose, onStatus, paused = false, className }: AlloyCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pausedRef = useRef(paused);
  const wakeRef = useRef<() => void>(() => {});

  useEffect(() => {
    pausedRef.current = paused;
    wakeRef.current();
  }, [paused]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const tier = deviceTier();
    if (tier === "static") {
      onStatus?.("static");
      return;
    }

    let engine: AlloyEngine | null = null;
    let frame = 0;
    let last = 0;
    let visible = true;
    let gone = false;
    let dpr = Math.min(window.devicePixelRatio || 1, tier === "lite" ? 1.5 : 2);
    let width = 0;
    let slow = 0;
    let measured = 0;
    const forced = new URLSearchParams(window.location.search).get("3d") === "on";

    const size = (force = false) => {
      if (!engine) return;
      const box = canvas.getBoundingClientRect();
      // Phone address bars change the height while scrolling. Only a real resize matters.
      if (!force && Math.abs(box.width - width) < 1 && tier === "lite") return;
      width = box.width;
      engine.resize(Math.max(1, box.width), Math.max(1, box.height), dpr);
    };

    const giveUp = () => {
      gone = true;
      cancelAnimationFrame(frame);
      onStatus?.("static");
    };

    const tick = (now: number) => {
      frame = 0;
      if (!engine || gone) return;
      const dt = last ? (now - last) / 1000 : 1 / 60;
      last = now;
      engine.setPose(getPose());
      if (pausedRef.current) engine.settle();
      engine.render(pausedRef.current ? 0 : dt);

      // Struggling device: first drop resolution, then fall back to the stills.
      if (!forced && measured < 90 && dt < 0.5) {
        measured++;
        if (dt > 0.034) slow++;
        if (measured === 90 && slow > 45) {
          if (dpr > 1) {
            dpr = 1;
            size(true);
            measured = slow = 0;
          } else {
            giveUp();
            return;
          }
        }
      }
      schedule();
    };

    const schedule = () => {
      if (!frame && visible && !document.hidden && !gone && !pausedRef.current) frame = requestAnimationFrame(tick);
    };
    const wake = () => {
      last = 0;
      schedule();
    };
    wakeRef.current = wake;

    // While paused, scrolling still moves between scenes, without animation.
    const onScroll = () => {
      if (pausedRef.current && !frame && visible) frame = requestAnimationFrame(tick);
    };
    const onPointer = (e: PointerEvent) => {
      if (e.pointerType === "mouse") {
        engine?.setPointer((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
      }
    };
    const onLost = (e: Event) => {
      e.preventDefault();
      giveUp();
    };

    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      wake();
    });
    const resizer = new ResizeObserver(() => {
      size();
      onScroll();
    });

    const start = () => {
      import("./alloy-engine")
        .then(({ AlloyEngine: Engine }) => {
          if (gone) return;
          engine = new Engine(canvas, { lite: tier === "lite", pose: getPose() });
          size(true);
          observer.observe(canvas);
          resizer.observe(canvas);
          engine.render(0);
          onStatus?.("live");
          wake();
        })
        .catch(() => giveUp());
    };
    // Let the page paint and become usable before loading three.js.
    const idle = window.requestIdleCallback
      ? window.requestIdleCallback(start, { timeout: 1500 })
      : window.setTimeout(start, 300);

    window.addEventListener("pointermove", onPointer, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("visibilitychange", wake);
    canvas.addEventListener("webglcontextlost", onLost);

    return () => {
      gone = true;
      cancelAnimationFrame(frame);
      if (window.cancelIdleCallback) window.cancelIdleCallback(idle as number);
      else clearTimeout(idle);
      observer.disconnect();
      resizer.disconnect();
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("visibilitychange", wake);
      canvas.removeEventListener("webglcontextlost", onLost);
      engine?.dispose();
    };
  }, [getPose, onStatus]);

  return <canvas ref={canvasRef} aria-hidden="true" className={className} />;
}
