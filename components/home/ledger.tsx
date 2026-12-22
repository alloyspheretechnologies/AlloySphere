import type { ReactNode } from "react";
import Link from "next/link";

/** A titled list on the page itself: a strong rule on top, thin rules between rows. */
export function Ledger({ title, action, children }: { title: string; action?: { label: string; href: string }; children: ReactNode }) {
  return (
    <section>
      <div className="flex min-h-12 items-center justify-between gap-4 border-b-2 border-white">
        <h2 className="text-xl font-bold">{title}</h2>
        {action && (
          <Link href={action.href} className="inline-flex min-h-11 shrink-0 items-center whitespace-nowrap text-[15px] font-medium underline decoration-sunshine decoration-2 underline-offset-[5px] hover:decoration-white">
            {action.label}
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

export function LedgerRow({ href, title, detail, side }: { href: string; title: string; detail?: ReactNode; side?: ReactNode }) {
  return (
    <li className="border-b border-white/15">
      <Link href={href} className="group flex items-center justify-between gap-5 py-4">
        <span className="min-w-0">
          <span className="block text-[17px] font-semibold leading-snug underline-offset-4 group-hover:underline">{title}</span>
          {detail && <span className="mt-0.5 block text-[15px] text-on-surface-variant">{detail}</span>}
        </span>
        {side && <span className="shrink-0 text-right text-[15px]">{side}</span>}
      </Link>
    </li>
  );
}

export function LedgerEmpty({ children }: { children: ReactNode }) {
  return <p className="max-w-[30rem] py-5 leading-relaxed text-on-surface-variant [&_a]:text-white [&_a]:underline [&_a]:underline-offset-4">{children}</p>;
}

export interface Fact {
  count: number;
  one: string;
  many: string;
  href: string;
}

/** "You have 4 open roles, no applications to review and 1 investor request." Each part is a link. */
export function Standing({ facts }: { facts: Fact[] }) {
  return (
    <p className="mt-4 max-w-[46rem] text-[clamp(1.1rem,1.9vw,1.45rem)] leading-[1.55] text-on-surface-variant">
      You have{" "}
      {facts.map((f, i) => (
        <span key={f.many}>
          {i > 0 && (i === facts.length - 1 ? " and " : ", ")}
          <Link
            href={f.href}
            className={
              f.count
                ? "font-semibold text-white underline decoration-sunshine decoration-[3px] underline-offset-[5px] hover:decoration-white"
                : "underline decoration-white/25 decoration-1 underline-offset-[5px] hover:text-white hover:decoration-white"
            }
          >
            {f.count || "no"} {f.count === 1 ? f.one : f.many}
          </Link>
        </span>
      ))}
      .
    </p>
  );
}
