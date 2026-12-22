import type { AlloyPose } from "./alloy-engine";

/** Scenes on the landing page, in scroll order. */
export type SceneName = "hero" | "founders" | "talent" | "investors" | "together";

export const SCENES: SceneName[] = ["hero", "founders", "talent", "investors", "together"];

/** Yaw that turns a given piece (0 founders, 1 talent, 2 investors) towards the viewer. */
export function yawFor(piece: number, turns = 0): number {
  return (piece * 2 * Math.PI) / 3 - Math.PI / 2 + turns * 2 * Math.PI;
}

const WIDE: Record<SceneName, AlloyPose> = {
  // Turned so all three pieces show and close enough together to read as one sphere.
  // Story sets y and size to fit the space under the headline.
  hero: { x: 0.42, y: -0.4, size: 0.5, rx: 0.12, ry: yawFor(0) + 0.2, rz: -0.32, open: [0.13, 0.13, 0.13], filings: 1, shadow: 0 },
  founders: { x: 0.44, y: 0, size: 0.6, rx: 0.12, ry: yawFor(0) + 0.42, rz: -0.18, open: [0.62, 0.06, 0.06], filings: 0.9, shadow: 0 },
  talent: { x: -0.46, y: 0.02, size: 0.6, rx: 0.1, ry: yawFor(1) - 0.42, rz: 0.2, open: [0.06, 0.62, 0.06], filings: 0.9, shadow: 0.7 },
  investors: { x: 0.44, y: 0.02, size: 0.6, rx: 0.12, ry: yawFor(2) + 0.42, rz: -0.18, open: [0.06, 0.06, 0.62], filings: 0.9, shadow: 0.8 },
  together: { x: 0.46, y: 0.2, size: 0.48, rx: 0.3, ry: yawFor(3) + 0.6, rz: -0.3, open: [0.006, 0.006, 0.006], filings: 0, shadow: 0 },
};

/** Phones and portrait tablets: sphere above, words below. */
const TALL: Record<SceneName, AlloyPose> = {
  hero: { ...WIDE.hero, x: 0.02, size: 0.76, rx: 0.3, ry: yawFor(0) + 0.4 },
  founders: { ...WIDE.founders, x: -0.02, y: 0.42, size: 0.56 },
  talent: { ...WIDE.talent, x: 0.02, y: 0.42, size: 0.56 },
  investors: { ...WIDE.investors, x: -0.02, y: 0.42, size: 0.56 },
  together: { ...WIDE.together, x: 0.02, y: 0.52, size: 0.5 },
};

export function poseFor(scene: SceneName, tall: boolean): AlloyPose {
  return (tall ? TALL : WIDE)[scene];
}

/** How far the hero sphere reaches past its nominal size, with pieces open and moving. */
const HERO_REACH = 1.16;

/** The hero sphere, whole, between two heights on screen (pixels from the top), beside the words. */
export function fitHero(top: number, bottom: number, width: number, height: number): AlloyPose {
  const room = Math.max(0, bottom - top);
  const size = Math.min(room / HERO_REACH, width * 0.42) / Math.min(width, height);
  return { ...WIDE.hero, x: height <= 520 ? 0.52 : WIDE.hero.x, size, y: 1 - (top + bottom) / height };
}

/** Beside the words: a role's sphere, small enough that its open piece stays on screen. */
export function fitWide(scene: SceneName, width: number, height: number): AlloyPose {
  const base = WIDE[scene];
  return { ...base, size: Math.min(base.size, (width * 0.31) / Math.min(width, height)) };
}

/** How far each sphere reaches above and below its centre, in radii: open piece above, shadow below. */
const TALL_REACH: Record<SceneName, [number, number]> = {
  hero: [HERO_REACH, HERO_REACH],
  founders: [1.24, 1.24],
  talent: [1.24, 1.5],
  investors: [1.24, 1.5],
  together: [1.06, 1.06],
};

/** On upright screens: a scene's sphere, whole, between the top bar and that scene's words. */
export function fitTall(scene: SceneName, top: number, bottom: number, width: number, height: number): AlloyPose {
  const base = TALL[scene];
  const [up, down] = TALL_REACH[scene];
  const short = Math.min(width, height);
  const radius = Math.min(Math.max(0, bottom - top) / (up + down), (short * base.size) / 2);
  const centre = (top + bottom + (up - down) * radius) / 2;
  return { ...base, size: (radius * 2) / short, y: 1 - (2 * centre) / height };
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
