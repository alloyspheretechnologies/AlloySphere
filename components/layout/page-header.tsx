import type { ReactNode } from "react";

/** Opening of every public page: one wide headline, one plain sentence, then what to do. */
export function PageHeader({ title, lead, children }: { title: string; lead?: ReactNode; children?: ReactNode }) {
  return (
    <header className="pb-10 pt-4 sm:pb-14 sm:pt-8">
      <h1 className="display max-w-[18ch] text-[clamp(2.2rem,5.4vw,4.25rem)]">{title}</h1>
      {lead && <p className="mt-5 max-w-[38rem] text-base leading-relaxed text-on-surface-variant sm:text-lg">{lead}</p>}
      {children && <div className="mt-7 flex flex-wrap items-center gap-3">{children}</div>}
    </header>
  );
}

export const primaryButton =
  "inline-flex min-h-12 items-center justify-center rounded-lg bg-graphite px-6 text-[15px] font-semibold text-cloud transition-colors hover:bg-[#34383f] disabled:opacity-60";
export const sunButton =
  "inline-flex min-h-12 items-center justify-center rounded-lg bg-sunshine px-6 text-[15px] font-semibold text-graphite transition-colors hover:bg-[#ffdc66] disabled:opacity-60";
export const outlineButton =
  "inline-flex min-h-12 items-center justify-center rounded-lg border border-white/30 px-6 text-[15px] font-semibold text-white transition-colors hover:border-white disabled:opacity-60";
