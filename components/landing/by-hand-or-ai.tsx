"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";

/**
 * A working example of the real "Draft with AI" step on the hiring page.
 * It is a scripted demo with example text and never calls the AI service.
 */
const DRAFT =
  "You’ll own our app’s screens from sketch to shipped. In your first month you’ll redesign sign-up with the founder and test it with ten real users. You might be a fit if you’ve designed something people actually used, even a college project.";

const AI_TASKS = [
  { icon: "work", title: "Job descriptions", body: "for founders hiring" },
  { icon: "monitoring", title: "Investor summaries", body: "and a readiness check" },
  { icon: "edit_note", title: "Application notes", body: "for talent applying" },
  { icon: "person", title: "Profile bios", body: "for everyone" },
];

export function ByHandOrAi() {
  const [mode, setMode] = useState<"hand" | "ai">("ai");
  const [text, setText] = useState("");
  const [phase, setPhase] = useState<"empty" | "drafting" | "ready" | "posted">("empty");
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const stop = () => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
  };
  useEffect(() => stop, []);

  const draft = () => {
    stop();
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setText(DRAFT);
      setPhase("ready");
      return;
    }
    let n = 0;
    setText("");
    setPhase("drafting");
    timer.current = setInterval(() => {
      n += 4;
      setText(DRAFT.slice(0, n));
      if (n >= DRAFT.length) {
        stop();
        setPhase("ready");
      }
    }, 24);
  };

  const switchTo = (next: "hand" | "ai") => {
    stop();
    setMode(next);
    setText("");
    setPhase("empty");
  };

  const canPost = text.trim().length > 0 && phase !== "drafting" && phase !== "posted";

  return (
    <div className="mt-10 grid gap-8 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:gap-14">
      <div className="theme-cloud rounded-2xl p-4 shadow-[0_30px_70px_-30px_rgba(0,0,0,.8)] sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-lg font-semibold">Post a role</p>
          <div className="flex rounded-lg bg-[#e4e4de] p-1 text-sm font-semibold" role="group" aria-label="How to write it">
            {(["hand", "ai"] as const).map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={mode === m}
                onClick={() => switchTo(m)}
                className={`min-h-10 rounded-md px-4 transition-colors ${mode === m ? "bg-graphite text-cloud" : "text-[#50545c] hover:text-graphite"}`}
              >
                {m === "hand" ? "By hand" : "With AI"}
              </button>
            ))}
          </div>
        </div>

        <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
          <div className="rounded-lg border border-white/15 bg-surface-container px-3 py-2">
            <dt className="text-on-surface-variant">Role</dt>
            <dd className="mt-0.5 font-medium">Product designer</dd>
          </div>
          <div className="rounded-lg border border-white/15 bg-surface-container px-3 py-2">
            <dt className="text-on-surface-variant">Skills</dt>
            <dd className="mt-0.5 font-medium">Figma, user research</dd>
          </div>
        </dl>

        <label htmlFor="demo-description" className="mt-4 block text-sm text-on-surface-variant">
          Description
        </label>
        <textarea
          id="demo-description"
          value={text}
          readOnly={phase === "drafting"}
          onChange={(e) => {
            setText(e.target.value);
            setPhase(e.target.value ? "ready" : "empty");
          }}
          placeholder={mode === "hand" ? "Try it: type what this person will do" : "Press “Draft with AI” to see a first draft here"}
          className="mt-1 block h-44 w-full resize-none rounded-lg border border-white/15 bg-surface-container p-3 text-[15px] leading-relaxed outline-offset-2 placeholder:text-on-surface-variant sm:h-36"
        />

        <div className="mt-4 flex flex-wrap items-center gap-3">
          {mode === "ai" && (
            <button
              type="button"
              onClick={draft}
              disabled={phase === "drafting"}
              className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-sunshine px-5 text-sm font-semibold text-graphite hover:bg-[#ffdc66] disabled:opacity-70"
            >
              <span aria-hidden="true" className="material-symbols-outlined text-[18px]">
                auto_awesome
              </span>
              {phase === "drafting" ? "Drafting…" : text ? "Draft again" : "Draft with AI"}
            </button>
          )}
          <button
            type="button"
            onClick={() => setPhase("posted")}
            disabled={!canPost}
            className="inline-flex min-h-11 items-center rounded-lg bg-graphite px-5 text-sm font-semibold text-cloud transition-opacity hover:bg-[#34383f] disabled:opacity-35"
          >
            Post role
          </button>
          <p className="text-sm text-on-surface-variant" aria-live="polite">
            {phase === "ready" && mode === "ai" && "Edit anything. It’s posted only when you say so."}
            {phase === "posted" && "On the real page, this is where your role goes live."}
          </p>
        </div>
        <p className="mt-4 text-xs text-on-surface-variant">This is an example. Nothing you type here is saved or sent.</p>
      </div>

      <div className="self-end">
        <p className="text-base font-semibold">AI can write a first draft of</p>
        <ul className="mt-3">
          {AI_TASKS.map((task) => (
            <li key={task.title} className="flex items-center gap-3 border-t border-white/20 py-3 last:border-b">
              <span aria-hidden="true" className="material-symbols-outlined text-[22px] text-sunshine">
                {task.icon}
              </span>
              <span>
                <span className="font-semibold">{task.title}</span> <span className="text-[#b9bdc5]">{task.body}</span>
              </span>
            </li>
          ))}
        </ul>
        <Link
          href="/role-selection"
          className="mt-6 inline-flex min-h-12 items-center rounded-lg bg-sunshine px-6 font-semibold text-graphite transition-colors hover:bg-white"
        >
          Try it on your startup
        </Link>
      </div>
    </div>
  );
}
