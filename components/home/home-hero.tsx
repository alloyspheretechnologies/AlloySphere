"use client";

import Link from "next/link";
import { AlloyStage } from "@/components/alloy/alloy-stage";
import type { ChecklistStep } from "@/lib/onboarding/first-run";

const PIECE = { founder: 0, talent: 1, investor: 2 } as const;

const READY: Record<string, { text: string; label: string; href: string }> = {
  founder: { text: "Your profile is complete. Keep posting progress so investors and talent see it.", label: "Post an update", href: "/feed" },
  talent: { text: "Your profile is complete. New roles are matched to your skills as startups post them.", label: "Browse roles", href: "/jobs" },
  investor: { text: "Your profile is complete. Follow startups to see their progress as it happens.", label: "Browse startups", href: "/discover" },
};

/** The dashboard's opening: your piece of the AlloySphere slots in as you finish setting up. */
export function HomeHero({ greeting, name, role, steps }: { greeting: string; name: string; role: string; steps: ChecklistStep[] | null }) {
  const total = steps?.length ?? 0;
  const done = steps?.filter((s) => s.done).length ?? 0;
  const next = steps?.find((s) => !s.done);
  const ready = READY[role] ?? READY.talent;

  return (
    <section className="glass-panel relative grid overflow-hidden rounded-3xl sm:min-h-80 sm:grid-cols-[1.15fr_1fr]">
      <div className="relative z-10 order-2 flex flex-col justify-center p-6 pt-0 sm:order-1 sm:p-9 lg:p-12">
        <h1 className="display text-[clamp(2.1rem,4.6vw,3.9rem)]">
          {greeting}, {name}
        </h1>
        {!steps ? (
          <p className="mt-4 min-h-32 text-on-surface-variant sm:text-lg">Here&apos;s what needs you today.</p>
        ) : next ? (
          <>
            <p className="mt-4 max-w-[30rem] text-on-surface-variant sm:text-lg">
              Your piece slots into place as you finish setting up. {done} of {total} steps are done.
            </p>
            <div
              className="mt-5 flex max-w-[26rem] gap-1.5"
              role="progressbar"
              aria-label="Setup progress"
              aria-valuenow={done}
              aria-valuemin={0}
              aria-valuemax={total}
            >
              {steps.map((s, i) => (
                <span key={s.key} className={`h-2.5 flex-1 rounded-full ${i < done ? "bg-sunshine shadow-[0_2px_0_#b98a0b]" : "bg-black shadow-[var(--well)]"}`} />
              ))}
            </div>
            <div className="mt-7">
              <Link href={next.href} className="inline-flex min-h-12 items-center rounded-lg bg-primary px-6 text-[15px] font-semibold text-on-primary">
                {next.label}
              </Link>
              <p className="mt-3 text-sm text-on-surface-variant">{next.hint}</p>
            </div>
          </>
        ) : (
          <>
            <p className="mt-4 max-w-[30rem] text-on-surface-variant sm:text-lg">{ready.text}</p>
            <Link href={ready.href} className="mt-7 inline-flex min-h-12 items-center self-start rounded-lg bg-primary px-6 text-[15px] font-semibold text-on-primary">
              {ready.label}
            </Link>
          </>
        )}
      </div>
      <div className="relative order-1 h-52 sm:order-2 sm:h-auto">
        <AlloyStage
          focus={next || !steps ? (PIECE[role as keyof typeof PIECE] ?? 1) : null}
          joined={total ? done / total : 0}
          className="absolute inset-0"
        />
      </div>
    </section>
  );
}
