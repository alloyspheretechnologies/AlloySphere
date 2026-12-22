import type { ReactNode } from "react";
import { Art, type ArtName } from "@/components/alloy/art";
import { Tilt } from "@/components/alloy/tilt";

/** Title block of every signed-in page: what this is, what to do, and its 3D object. */
export function AppHeader({
  title,
  lead,
  art,
  children,
  className = "mb-7 md:mb-9",
}: {
  title: ReactNode;
  lead?: ReactNode;
  art: ArtName;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <Tilt className={className}>
      <header className="flex items-end gap-4 border-b-2 border-white pb-5 pt-2 sm:gap-8 sm:pb-6">
        <div className="min-w-0 flex-1 self-start">
          <h1 className="display text-[clamp(2rem,4.4vw,3.4rem)]">{title}</h1>
          {lead && <p className="mt-3 max-w-[38rem] text-base leading-relaxed text-on-surface-variant sm:text-[17px]">{lead}</p>}
          {children && <div className="mt-5 flex flex-wrap items-center gap-3">{children}</div>}
        </div>
        {/* Stands on the rule, like an object on a shelf. */}
        <div aria-hidden="true" className="relative -mb-7 shrink-0 self-end sm:-mb-9" data-tilt="">
          <Art name={art} size={176} eager className="h-20 w-20 sm:h-36 sm:w-36 lg:h-44 lg:w-44" />
        </div>
      </header>
    </Tilt>
  );
}
