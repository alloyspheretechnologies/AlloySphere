"use client";

import { Icon } from "@/components/ui/icon";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { AlloyCanvas, type AlloyStatus } from "@/components/alloy/alloy-canvas";
import type { AlloyPose } from "@/components/alloy/alloy-engine";
import { fitHero, mixPose, poseFor, SCENES, type SceneName } from "@/components/alloy/poses";
import { ByHandOrAi } from "./by-hand-or-ai";
import styles from "./story.module.css";

const ROLES = [
  {
    scene: "founders",
    who: "Founders",
    ground: styles.graphite,
    title: "Show what you’ve built",
    line: "Put your startup in front of people who can help it grow: the ones who might join, and the ones who might fund it.",
    steps: [
      "Create a free startup profile and post your progress",
      "List open roles and review every applicant in one place",
      "Ask for investor introductions and share a private data room",
    ],
    href: "/role-selection",
    cta: "Create your startup profile",
  },
  {
    scene: "talent",
    who: "Talent",
    ground: styles.sunshine,
    title: "Get hired for what you can do",
    line: "Your first startup role shouldn’t depend on who you know. Add your skills and let your work speak.",
    steps: [
      "See roles matched to your skills, with pay where it’s listed",
      "Apply with a short note to the founder",
      "Track every application and every reply",
    ],
    href: "/opportunities",
    cta: "Browse open roles",
  },
  {
    scene: "investors",
    who: "Investors",
    ground: styles.cloud,
    title: "See the work before the pitch",
    line: "Follow early-stage startups while they build, so the first conversation starts from evidence.",
    steps: [
      "Browse startups by stage and sector",
      "Follow and shortlist the ones you like",
      "Request a pitch or data room access when you want to talk",
    ],
    href: "/discover",
    cta: "Browse startups",
  },
] as const;

const smooth = (t: number) => t * t * (3 - 2 * t);

/** Same condition as the two-column rule in story.module.css. */
const SIDE_BY_SIDE = "(min-width: 900px) and (min-aspect-ratio: 1/1), (min-width: 640px) and (min-aspect-ratio: 13/10)";

export function Story({ cohort }: { cohort: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const scenes = useRef<(HTMLElement | null)[]>([]);
  const headline = useRef<HTMLHeadingElement>(null);
  const nudge = useRef<number | null>(null);
  const nudged = useRef([0, 0, 0]);
  const [status, setStatus] = useState<AlloyStatus>("loading");
  const [paused, setPaused] = useState(false);

  const getPose = useCallback((): AlloyPose => {
    const height = window.innerHeight;
    const tall = !window.matchMedia(SIDE_BY_SIDE).matches;
    // Which scene is centred? 0 is the hero, 1.5 is halfway between 1 and 2.
    let position = 0;
    const tops = scenes.current.map((el) => (el ? el.getBoundingClientRect().top : Infinity));
    for (let i = 0; i < tops.length - 1; i++) {
      const span = tops[i + 1] - tops[i];
      if (tops[i] <= 0 && span > 0) position = i + Math.min(1, -tops[i] / span);
    }
    const index = Math.min(SCENES.length - 2, Math.floor(position));
    // Side by side, the sphere must finish crossing before the next heading reaches it.
    const [from, length] = tall ? [0.12, 0.76] : [0.06, 0.5];
    const between = Math.min(1, Math.max(0, (position - index - from) / length));
    let start = poseFor(SCENES[index], tall);
    if (index === 0 && !tall && headline.current) {
      // Short screens put the sphere beside the headline, all others under it.
      const top = height <= 520 ? 72 : headline.current.getBoundingClientRect().bottom - tops[0] + height * 0.015;
      start = fitHero(top, height - Math.max(16, height * 0.035), window.innerWidth, height);
    }
    const pose = mixPose(start, poseFor(SCENES[index + 1], tall), smooth(between));
    // Once the last scene reaches the top, the sphere scrolls away with it, clear of the words below.
    const last = tops[SCENES.length - 1];
    if (last < 0) pose.lift = (-2 * last) / height;

    // On phones the sphere sits above the words. Words fade as they scroll up to it,
    // so text never runs over the sphere. The last scene has a form, so it stays clear.
    for (let i = 0; i < SCENES.length; i++) {
      const words = scenes.current[i]?.querySelector<HTMLElement>("[data-words]");
      if (!words) continue;
      if (!tall || i === SCENES.length - 1) {
        words.style.removeProperty("--cut");
        continue;
      }
      const edge = ((1 - pose.y) / 2) * height + (Math.min(window.innerWidth, height) * pose.size * 1.2) / 2;
      words.style.setProperty("--cut", `${Math.round(edge + 8 - words.getBoundingClientRect().top)}px`);
    }

    // Hovering a role in the hero slides out that role's piece.
    for (let i = 0; i < 3; i++) {
      const goal = nudge.current === i && position < 0.5 ? 0.34 : 0;
      nudged.current[i] += (goal - nudged.current[i]) * 0.2;
      pose.open[i] += nudged.current[i];
    }
    return pose;
  }, []);

  useEffect(() => {
    const saved = window.localStorage.getItem("alloy-motion") === "paused";
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (saved) setPaused(true);
  }, []);

  const togglePaused = () => {
    setPaused((was) => {
      window.localStorage.setItem("alloy-motion", was ? "on" : "paused");
      return !was;
    });
  };

  useEffect(() => {
    scenes.current = SCENES.map((name) => root.current?.querySelector<HTMLElement>(`[data-scene="${name}"]`) ?? null);
  }, []);

  return (
    <div ref={root} className={`${styles.story} ${status === "live" ? styles.live : ""}`}>
      <div className={styles.stage}>
        <AlloyCanvas getPose={getPose} onStatus={setStatus} paused={paused} className={styles.canvas} />
      </div>

      <section data-scene="hero" className={`${styles.scene} ${styles.graphite} ${styles.hero}`}>
        <div className={styles.inner}>
          <Still scene="hero" priority />
          <div className={styles.words} data-words>
            <h1 ref={headline} className={`display ${styles.headline}`}>
              <span>Real progress. </span>
              <span>The right people.</span>
            </h1>
            <p className={`mt-6 max-w-[30rem] text-lg leading-relaxed sm:text-xl ${styles.soft}`}>
              AlloySphere is where early-stage startups show their work, hire their first team and meet investors.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                href="/role-selection"
                className="inline-flex min-h-12 items-center rounded-lg bg-sunshine px-7 font-semibold text-graphite transition-colors hover:bg-white"
              >
                Start free
              </Link>
              <Link
                href="/discover"
                className="inline-flex min-h-12 items-center rounded-lg border border-white/35 px-7 font-semibold transition-colors hover:border-white hover:bg-white/10"
              >
                Browse startups
              </Link>
            </div>
            <ul className={`mt-8 flex flex-wrap gap-x-6 gap-y-1 text-sm ${styles.soft}`} aria-label="Who it is for">
              {ROLES.map((role, i) => (
                <li key={role.who}>
                  <a
                    href={`#${role.scene}`}
                    onPointerEnter={() => (nudge.current = i)}
                    onPointerLeave={() => (nudge.current = null)}
                    onFocus={() => (nudge.current = i)}
                    onBlur={() => (nudge.current = null)}
                    className="inline-flex min-h-11 items-center gap-2 hover:text-white"
                  >
                    <span
                      aria-hidden="true"
                      className="h-3 w-3 rounded-full border border-white/40"
                      style={{ background: ["#ffd23f", "#f4f4f1", "#565a63"][i] }}
                    />
                    For {role.who.toLowerCase()}
                  </a>
                </li>
              ))}
            </ul>
            {cohort}
          </div>
        </div>
        {status === "live" && (
          <button
            type="button"
            onClick={togglePaused}
            aria-pressed={paused}
            className="absolute right-4 top-20 z-[2] inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-sm bg-graphite/70 text-white/80 hover:bg-graphite hover:text-white"
          >
            <Icon name={paused ? "play_arrow" : "pause"} className="text-[18px]" />
            <span className="[@media(max-height:520px)]:sr-only">{paused ? "Play motion" : "Pause motion"}</span>
          </button>
        )}
      </section>

      {ROLES.map((role, i) => (
        <section
          key={role.scene}
          id={role.scene}
          data-scene={role.scene}
          aria-labelledby={`${role.scene}-title`}
          className={`${styles.scene} ${role.ground} ${i === 1 ? styles.right : ""}`}
        >
          <div className={styles.inner}>
            <Still scene={role.scene} />
            <div className={styles.words} data-words>
              <p className="text-base font-semibold sm:text-lg">For {role.who.toLowerCase()}</p>
              <h2 id={`${role.scene}-title`} className="display mt-2 text-[clamp(2rem,4.6vw,3.9rem)]">
                {role.title}
              </h2>
              <p className={`mt-4 max-w-[34rem] text-base sm:text-lg ${styles.soft}`}>{role.line}</p>
              <ul className={styles.steps}>
                {role.steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ul>
              <Link
                href={role.href}
                className={`mt-6 inline-flex min-h-12 items-center rounded-lg px-6 font-semibold transition-colors ${
                  i === 0 ? "bg-sunshine text-graphite hover:bg-white" : "bg-graphite text-cloud hover:bg-[#34383f]"
                }`}
              >
                {role.cta}
              </Link>
            </div>
          </div>
        </section>
      ))}

      <section
        data-scene="together"
        aria-labelledby="together-title"
        className={`${styles.scene} ${styles.graphite} ${styles.together}`}
      >
        <div className={styles.inner}>
          <div className={styles.words} data-words>
            <h2 id="together-title" className="display max-w-[11ch] text-[clamp(2.3rem,5.6vw,4.8rem)]">
              By hand, or with your AI
            </h2>
            <p className={`mt-5 max-w-[30rem] text-base sm:text-lg ${styles.soft}`}>
              Everything on AlloySphere works without AI. If you already use one, connect it to your startup. It writes the
              drafts, and you approve each one.
            </p>
            <ByHandOrAi />
          </div>
        </div>
      </section>
    </div>
  );
}

function Still({ scene, priority = false }: { scene: SceneName; priority?: boolean }) {
  return (
    <div className={styles.still} aria-hidden="true">
      <Image
        src={`/alloy/${scene}.webp`}
        alt=""
        fill
        priority={priority}
        sizes="(max-width: 900px) 88vw, 44vw"
        className="object-contain"
      />
    </div>
  );
}
