import Image from "next/image";

const STILL: Record<string, string> = { founder: "founders", talent: "talent", investor: "investors" };

/** Profile cover: the member's own piece of the AlloySphere, close up. */
export function RoleCover({ role, className }: { role: string | null | undefined; className: string }) {
  return (
    <div aria-hidden="true" className={`overflow-hidden bg-surface-container-high ${className}`}>
      <Image
        src={`/alloy/${STILL[role ?? ""] ?? "hero"}.webp`}
        alt=""
        width={480}
        height={480}
        className="absolute right-[-8%] top-1/2 h-auto w-[300px] max-w-none -translate-y-[46%] sm:right-[2%] sm:w-[400px]"
      />
    </div>
  );
}
