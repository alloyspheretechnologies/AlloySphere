import Link from "next/link";
import { Art, type ArtName } from "@/components/alloy/art";
import { Tilt } from "@/components/alloy/tilt";

/** A dashboard number you can press: it always leads to the page behind it. */
export function NumberKey({ label, value, art, href }: { label: string; value: string | number; art: ArtName; href: string }) {
  return (
    <Tilt className="h-full">
      <Link
        href={href}
        className="glass-panel group flex h-full min-h-32 flex-col justify-between gap-2 rounded-2xl p-4 transition-[transform,background-color] duration-150 hover:-translate-y-1 hover:bg-surface-container-high active:translate-y-0.5 sm:p-5"
      >
        <span className="flex items-start justify-between gap-2">
          <span className="text-4xl font-bold leading-none tracking-tight [font-stretch:114%] sm:text-5xl">{value}</span>
          <span data-tilt="" className="-mr-1 -mt-1 shrink-0">
            <Art name={art} size={72} className="h-14 w-14 sm:h-[72px] sm:w-[72px]" />
          </span>
        </span>
        <span className="text-sm text-on-surface-variant group-hover:text-white sm:text-[15px]">{label}</span>
      </Link>
    </Tilt>
  );
}
