import type { AlloyPose } from "./alloy-engine";

/** Scenes on the landing page, in scroll order. */
export type SceneName = "hero" | "founders" | "talent" | "investors" | "together";

export const SCENES: SceneName[] = ["hero", "founders", "talent", "investors", "together"];

/** Yaw that turns a given piece (0 founders, 1 talent, 2 investors) towards the viewer. */
export function yawFor(piece: number, turns = 0): number {
  return (piece * 2 * Math.PI) / 3 - Math.PI / 2 + turns * 2 * Math.PI;
}

const WIDE: Record<SceneName, AlloyPose> = {
  hero: { x: 0.42, y: -0.5, size: 0.56, rx: 0.32, ry: yawFor(0) + 0.75, rz: -0.32, open: [0.2, 0.2, 0.2], filings: 1, shadow: 0 },
  founders: { x: 0.44, y: 0, size: 0.6, rx: 0.12, ry: yawFor(0) + 0.42, rz: -0.18, open: [0.62, 0.06, 0.06], filings: 0.9, shadow: 0 },
  talent: { x: -0.46, y: 0.02, size: 0.6, rx: 0.1, ry: yawFor(1) - 0.42, rz: 0.2, open: [0.06, 0.62, 0.06], filings: 0.9, shadow: 0.7 },
  investors: { x: 0.44, y: 0.02, size: 0.6, rx: 0.12, ry: yawFor(2) + 0.42, rz: -0.18, open: [0.06, 0.06, 0.62], filings: 0.9, shadow: 0.8 },
  together: { x: 0.92, y: 0.34, size: 0.78, rx: 0.3, ry: yawFor(3) + 0.6, rz: -0.3, open: [0.006, 0.006, 0.006], filings: 0, shadow: 0 },
};

/** Phones and portrait tablets: sphere above, words below. */
const TALL: Record<SceneName, AlloyPose> = {
  hero: { ...WIDE.hero, x: 0.02, y: 0.4, size: 0.72 },
  founders: { ...WIDE.founders, x: -0.02, y: 0.42, size: 0.56 },
  talent: { ...WIDE.talent, x: 0.02, y: 0.42, size: 0.56 },
  investors: { ...WIDE.investors, x: -0.02, y: 0.42, size: 0.56 },
  together: { ...WIDE.together, x: 0.72, y: 0.72, size: 0.62 },
};

export function poseFor(scene: SceneName, tall: boolean): AlloyPose {
  return (tall ? TALL : WIDE)[scene];
}

export function mixPose(a: AlloyPose, b: AlloyPose, t: number): AlloyPose {
  const m = (p: number, q: number) => p + (q - p) * t;
  return {
    x: m(a.x, b.x),
    y: m(a.y, b.y),
    size: m(a.size, b.size),
    rx: m(a.rx, b.rx),
    ry: m(a.ry, b.ry),
    rz: m(a.rz, b.rz),
    open: [m(a.open[0], b.open[0]), m(a.open[1], b.open[1]), m(a.open[2], b.open[2])],
    filings: m(a.filings, b.filings),
    shadow: m(a.shadow, b.shadow),
  };
}
