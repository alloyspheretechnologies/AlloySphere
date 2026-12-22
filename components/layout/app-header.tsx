import type { ReactNode } from "react";
import { Art, type ArtName } from "@/components/alloy/art";
import { Tilt } from "@/components/alloy/tilt";

/** Title block of every signed-in page: what this is, what to do, and its 3D object. */
export function AppHeader({
  title,
  lead,
  art,
  children,
  className = "mb-6 md:mb-8",
}: {
  title: ReactNode;
  lead?: ReactNode;
  art: ArtName;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <Tilt className={className}>
      <header className="glass-panel relative flex items-center gap-4 overflow-hidden rounded-3xl p-5 sm:p-7 lg:min-h-48 lg:p-9">
        <div className="min-w-0 flex-1">
          <h1 className="text-[clamp(1.6rem,3.4vw,2.6rem)] font-bold leading-[1.05]">{title}</h1>
          {lead && <p className="mt-2 max-w-[36rem] text-[15px] leading-relaxed text-on-surface-variant sm:mt-3 sm:text-base">{lead}</p>}
          {children && <div className="mt-5 flex flex-wrap items-center gap-3">{children}</div>}
        </div>
        <div aria-hidden="true" className="art-floor relative shrink-0 self-start sm:self-center lg:mr-6">
          <div data-tilt="">
            <Art name={art} size={176} eager className="h-[76px] w-[76px] sm:h-32 sm:w-32 lg:h-44 lg:w-44" />
          </div>
        </div>
      </header>
    </Tilt>
  );
}
