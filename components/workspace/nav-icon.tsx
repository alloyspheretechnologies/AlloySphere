import type { ReactNode } from "react";
import type { NavIconName } from "@/lib/navigation";

/**
 * AlloySphere's navigation icons, drawn on one 24px grid with one line weight.
 * `body` is the silhouette: an outline at rest, solid when you are on that page.
 * `detail` is drawn on top, and switches to the background colour when solid.
 */
const ICONS: Record<NavIconName | "settings" | "menu" | "search", { body?: ReactNode; detail?: ReactNode }> = {
  home: { body: <path d="M4 10.6 12 4l8 6.6V19a1.2 1.2 0 0 1-1.2 1.2h-4.1v-5.4H9.3v5.4H5.2A1.2 1.2 0 0 1 4 19z" /> },
  startup: {
    body: (
      <>
        <path d="M12 2.8c3.4 2.3 4.9 5.6 4.9 9.4v3.9H7.1v-3.9c0-3.8 1.5-7.1 4.9-9.4z" />
        <path d="M7.1 11.6 4 15v4l3.1-1.9zM16.9 11.6 20 15v4l-3.1-1.9z" />
      </>
    ),
    detail: (
      <>
        <circle cx="12" cy="10" r="1.7" />
        <path d="M12 19v2.2" className="nav-tail" />
      </>
    ),
  },
  hiring: {
    body: (
      <>
        <circle cx="9.5" cy="8" r="3.7" />
        <path d="M3 20.2c0-3.7 2.8-6.1 6.5-6.1s6.5 2.4 6.5 6.1z" />
      </>
    ),
    detail: <path d="M18.8 7.6v6M15.8 10.6h6" className="nav-tail" />,
  },
  fundraising: {
    body: (
      <>
        <rect x="3.6" y="13.2" width="4.2" height="7" rx="1" />
        <rect x="9.9" y="8.6" width="4.2" height="11.6" rx="1" />
        <rect x="16.2" y="3.8" width="4.2" height="16.4" rx="1" />
      </>
    ),
  },
  messages: {
    body: <path d="M5.8 4.2h12.4A1.8 1.8 0 0 1 20 6v8.6a1.8 1.8 0 0 1-1.8 1.8h-6.4l-4.4 3.9v-3.9H5.8A1.8 1.8 0 0 1 4 14.600V6a1.8 1.8 0 0 1 1.8-1.800z" />,
    detail: <path d="M8 8.700h8M8 12h5" />,
  },
  network: {
    body: (
      <>
        <circle cx="12" cy="6.3" r="2.9" />
        <circle cx="5.9" cy="17" r="2.9" />
        <circle cx="18.1" cy="17" r="2.9" />
      </>
    ),
    detail: <path d="M10.5 8.9 7.4 14.400M13.5 8.900l3.1 5.500M8.9 17h6.2" className="nav-tail" />,
  },
  ai: {
    body: <path d="M5.8 8.200h12.400v3.200a6.2 6.2 0 0 1-12.4 0z" />,
    detail: <path d="M8.8 3.800v4.200M15.2 3.800v4.200M12 17.800v3" className="nav-tail" />,
  },
  explore: { body: <circle cx="12" cy="12" r="8.6" />, detail: <path d="m15.6 8.4-2.1 5.1-5.1 2.1 2.1-5.100z" /> },
  shortlist: { body: <path d="M7 3.800h10a1 1 0 0 1 1 1v15.600l-6-4.3-6 4.300V4.800a1 1 0 0 1 1-1z" /> },
  pitches: { body: <rect x="3.4" y="5.2" width="17.2" height="13.6" rx="1.8" />, detail: <path d="m4.2 7.4 7.8 5.9 7.8-5.9" /> },
  roles: {
    body: <rect x="3.4" y="7.6" width="17.2" height="12.2" rx="1.8" />,
    detail: (
      <>
        <path d="M3.6 13h16.8" />
        <path d="M8.8 7.600V5.700a1.3 1.3 0 0 1 1.3-1.300h3.800a1.3 1.3 0 0 1 1.3 1.300v1.9" className="nav-tail" />
      </>
    ),
  },
  applications: {
    body: <path d="M7 3.600h6.600L18.4 8.400V19a1.3 1.3 0 0 1-1.3 1.300H7A1.3 1.3 0 0 1 5.7 19V4.900A1.3 1.3 0 0 1 7 3.600z" />,
    detail: <path d="m9.2 13.7 2.1 2.1 3.8-4.1" />,
  },
  team: {
    body: (
      <>
        <circle cx="8.7" cy="8.6" r="3.3" />
        <path d="M2.8 19.600c0-3.4 2.5-5.5 5.9-5.500s5.9 2.1 5.9 5.500z" />
      </>
    ),
    detail: <path d="M15.3 5.500a3.3 3.3 0 0 1 0 6.200M17.3 14.600c2.4.6 3.9 2.4 3.9 5" className="nav-tail" />,
  },
  settings: {
    detail: (
      <>
        <path d="M3.8 7.400h8.400M17.2 7.400h3M3.8 16.600h3M11.8 16.600h8.4" className="nav-tail" />
        <circle cx="14.7" cy="7.4" r="2.5" className="nav-tail" />
        <circle cx="9.3" cy="16.6" r="2.5" className="nav-tail" />
      </>
    ),
  },
  menu: { detail: <path d="M4 8h16M4 16h11" className="nav-tail" /> },
  search: {
    detail: (
      <>
        <circle cx="10.8" cy="10.8" r="6.3" className="nav-tail" />
        <path d="m15.5 15.5 4.7 4.7" className="nav-tail" />
      </>
    ),
  },
};

export function NavIcon({ name, solid = false, size = 24, className = "" }: { name: keyof typeof ICONS; solid?: boolean; size?: number; className?: string }) {
  const { body, detail } = ICONS[name];
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`shrink-0 ${solid ? "nav-solid" : ""} ${className}`}
    >
      {body && <g fill={solid ? "currentColor" : "none"}>{body}</g>}
      {detail && <g className="nav-detail">{detail}</g>}
    </svg>
  );
}
