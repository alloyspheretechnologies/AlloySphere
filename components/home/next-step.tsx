"use client";

import Link from "next/link";
import { AlloyStage } from "@/components/alloy/alloy-stage";
import { progress, type ChecklistStep } from "@/lib/onboarding/first-run";

const PIECE = { founder: 0, talent: 1, investor: 2 } as const;

const READY: Record<string, { title: string; text: string; label: string; href: string }> = {
  founder: { title: "What moved this week?", text: "A short update keeps your page worth sharing and gives people a reason to join.", label: "Post an update", href: "/feed?write=1" },
  talent: { title: "Find your next role", text: "New roles are matched to your skills as startups post them.", label: "Browse roles", href: "/jobs" },
  investor: { title: "See who is raising now", text: "Follow a startup to see its progress as it happens.", label: "Browse startups", href: "/discover" },
};

/**
 * The one thing to do next, beside a sphere that closes up as setup finishes.
 * The rest of the steps are listed next to it.
 */
export function NextStep({ role, steps, onHide }: { role: string; steps: ChecklistStep[] | null; onHide: () => void }) {
  // Hold the space until we know which step is next.
  if (!steps) return <div className="min-h-[25rem] rounded-[28px] bg-graphite" />;

  const next = steps.find((s) => !s.done);
  const { done, total } = progress(steps);
  const later = steps.filter((s) => !s.done && s !== next);
  const finished = steps.filter((s) => s.done);
  const ready = READY[role] ?? READY.talent;
  const main = next ? { title: next.label, text: next.hint, label: next.action, href: next.href } : ready;

  return (
    <div className={next ? "grid gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,1fr)_17.5rem]" : ""}>
      <section aria-labelledby="next-step" className="relative isolate overflow-hidden rounded-[28px] bg-graphite text-cloud sm:min-h-[25rem]">
        <div className="relative z-10 flex min-h-[inherit] flex-col p-6 pt-52 sm:max-w-[58%] sm:p-10">
          <h2 id="next-step" className="display text-[clamp(1.9rem,3.5vw,3.1rem)]">
            {main.title}
          </h2>
          <p className="mt-4 max-w-[24rem] text-[17px] leading-relaxed text-[#c3c6cc]">{main.text}</p>
          <Link href={main.href} className="mt-7 inline-flex min-h-12 items-center self-start rounded-lg bg-sunshine px-6 font-semibold text-graphite">
            {main.label}
          </Link>
          {next && (
            <div className="mt-10 sm:mt-auto sm:pt-10">
              <div role="progressbar" aria-label="Setup" aria-valuenow={done} aria-valuemin={0} aria-valuemax={total} className="h-1.5 max-w-60 overflow-hidden rounded-full bg-[#3a3f47]">
                <div className="h-full rounded-full bg-sunshine transition-[width] duration-700" style={{ width: `${(done / total) * 100}%` }} />
              </div>
              <p className="mt-2.5 text-sm text-[#c3c6cc]">
                {done} of {total} setup steps done
              </p>
            </div>
          )}
        </div>
        <AlloyStage
          focus={next ? (PIECE[role as keyof typeof PIECE] ?? 1) : null}
          joined={total ? done / total : 0}
          className="absolute -top-6 left-1/2 h-60 w-60 -translate-x-1/2 sm:-right-[3%] sm:left-auto sm:top-1/2 sm:h-[31rem] sm:w-[31rem] sm:-translate-y-1/2 sm:translate-x-0"
        />
      </section>

      {next && (
        <section aria-labelledby="after-that" className="lg:pt-2">
          <div className="flex items-baseline justify-between">
            <h2 id="after-that" className="text-lg font-bold">
              {later.length ? "After that" : "Last step"}
            </h2>
            <button type="button" onClick={onHide} className="min-h-11 text-sm text-on-surface-variant underline-offset-4 hover:text-white hover:underline">
              Hide setup
            </button>
          </div>
          <ul>
            {later.map((s) => (
              <li key={s.key} className="border-t border-white/15">
                <Link href={s.href} className="block py-3 font-medium leading-snug underline-offset-4 hover:underline">
                  {s.label}
                </Link>
              </li>
            ))}
            {finished.map((s) => (
              <li key={s.key} className="flex gap-2.5 border-t border-white/15 py-3 leading-snug text-on-surface-variant">
                <svg viewBox="0 0 20 20" className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true">
                  <circle cx="10" cy="10" r="9" fill="#ffd23f" />
                  <path d="m6.2 10.3 2.6 2.6 5-5.4" fill="none" stroke="#1c1e22" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <span>
                  {s.label}
                  <span className="sr-only"> (done)</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
