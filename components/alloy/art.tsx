import Image from "next/image";

/**
 * The 3D icon set. Each one is a transparent still in public/alloy/icons,
 * rendered from the same materials and lights as the AlloySphere.
 */
export type ArtName =
  | "applications" | "cohort" | "community" | "connect" | "discover" | "folder" | "growth"
  | "home" | "investors" | "messages" | "profile" | "requests" | "settings" | "shortlist"
  | "startup" | "team" | "views" | "work" | "workspace";

/** Navigation items name a Material symbol. This finds the 3D version of it. */
const BY_SYMBOL: Record<string, ArtName> = {
  home: "home",
  explore: "discover",
  chat: "messages",
  handshake: "requests",
  grid_view: "workspace",
  dynamic_feed: "community",
  account_balance_wallet: "investors",
  school: "cohort",
  bolt: "connect",
  hub: "connect",
  cable: "connect",
  power: "connect",
  rocket_launch: "startup",
  work: "work",
  monitoring: "growth",
  visibility: "views",
  folder_shared: "folder",
  bookmarks: "shortlist",
  description: "applications",
  group: "team",
  settings: "settings",
  person: "profile",
};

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

/** 3D icon for a navigation item, or its flat symbol if there is no 3D version. */
export function NavArt({ symbol, size, className = "" }: { symbol: string; size: number; className?: string }) {
  const name = BY_SYMBOL[symbol];
  if (name) return <Art name={name} size={size} className={className} eager />;
  return (
    <span aria-hidden="true" className={`material-symbols-outlined grid place-items-center ${className}`} style={{ width: size, height: size }}>
      {symbol}
    </span>
  );
}
