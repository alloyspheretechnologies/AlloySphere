import Image from "next/image";

/**
 * The 3D icon set. Each one is a transparent still in public/alloy/icons,
 * rendered from the same materials and lights as the AlloySphere.
 */
export type ArtName =
  | "applications" | "cohort" | "community" | "connect" | "discover" | "folder" | "growth"
  | "home" | "investors" | "messages" | "profile" | "requests" | "settings" | "shortlist"
  | "startup" | "team" | "views" | "work" | "workspace";

/** One icon from the set. */
export function Art({ name, size, className = "", eager = false }: { name: ArtName; size: number; className?: string; eager?: boolean }) {
  return (
    <Image
      src={`/alloy/icons/${name}.webp`}
      alt=""
      width={size}
      height={size}
      loading={eager ? "eager" : "lazy"}
      className={`select-none ${className}`}
      draggable={false}
    />
  );
}
