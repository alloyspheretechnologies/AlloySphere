import type { ReactNode } from "react";

/**
 * The AlloySphere icon set: one 24px grid, one line weight, round ends.
 * Same hand as the navigation icons in components/workspace/nav-icon.tsx.
 * Icons take the size of the text around them, so `text-[18px]` sets 18px.
 */
const ICONS = {
  add: <path d="M12 5v14M5 12h14" />,
  account_balance: <path d="M4 9.2 12 4l8 5.2zM6.5 9.5v7.5M12 9.5v7.5M17.5 9.5v7.5M4 20h16" />,
  account_circle: <><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="10" r="2.7" /><path d="M6.7 18.5c1-2.6 2.9-3.7 5.3-3.7s4.3 1.1 5.3 3.7" /></>,
  alternate_email: <><circle cx="12" cy="12" r="3.5" /><path d="M15.5 8.5v4.7a2.5 2.5 0 0 0 5 0V12a8.5 8.5 0 1 0-3.4 6.8" /></>,
  analytics: <path d="M4 4v16h16M8.5 16v-4M13 16V8M17.5 16v-6" />,
  arrow_back: <path d="M19 12H5M11 5.5 4.5 12l6.5 6.5" />,
  badge: <><rect x="4" y="6.5" width="16" height="13" rx="1.8" /><path d="M10 6.5V4h4v2.5M14.5 11.5H17M14.5 15H17" /><circle cx="9.2" cy="11.8" r="1.7" /><path d="M6.7 16.5c.4-1.3 1.3-1.9 2.5-1.9s2.1.6 2.5 1.9" /></>,
  bookmark: <path d="M6.5 4h11v16L12 15.8 6.5 20z" />,
  bookmark_remove: <path d="M17.5 11v9L12 15.8 6.5 20V4H12M15.5 6h5" />,
  brush: <path d="M19.8 4.2c-3.3 1-7.3 4.6-9.3 7.8l1.5 1.5c3.2-2 6.8-6 7.8-9.3zM9 13.5c-2 0-3 1.3-3 3 0 1.4-.7 2.5-2 3 3.5 1 7.3-.3 7.3-3.3 0-1.5-.9-2.7-2.3-2.7z" />,
  build: <path d="M14.8 4.3a4.8 4.8 0 0 0-5.6 6.5L4 16v4h4l5.2-5.2a4.8 4.8 0 0 0 6.5-5.6L16.5 12 12 7.5z" />,
  business_center: <><rect x="3.5" y="7.5" width="17" height="12" rx="1.8" /><path d="M9 7.5V4.8h6v2.7M3.5 13h17M12 11.8v2.4" /></>,
  calendar_today: <><rect x="4" y="5.5" width="16" height="14.5" rx="1.8" /><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" /></>,
  campaign: <path d="M4 10v4h3.5L17 19V5l-9.5 5zM8 14l1.5 5.5M20 10v4" />,
  cancel: <><circle cx="12" cy="12" r="8.5" /><path d="m9 9 6 6M15 9l-6 6" /></>,
  chat: <><path d="M5.8 4.2h12.4A1.8 1.8 0 0 1 20 6v8.6a1.8 1.8 0 0 1-1.8 1.8h-6.4l-4.4 3.9v-3.9H5.8A1.8 1.8 0 0 1 4 14.6V6a1.8 1.8 0 0 1 1.8-1.8z" /><path d="M8 8.7h8M8 12h5" data-detail="" /></>,
  chat_bubble: <path d="M5.8 4.2h12.4A1.8 1.8 0 0 1 20 6v8.6a1.8 1.8 0 0 1-1.8 1.8h-6.4l-4.4 3.9v-3.9H5.8A1.8 1.8 0 0 1 4 14.6V6a1.8 1.8 0 0 1 1.8-1.8z" />,
  check: <path d="m5 12.5 4.5 4.5L19 7" />,
  check_circle: <><circle cx="12" cy="12" r="8.5" /><path d="m8.3 12.3 2.6 2.6 4.9-5.4" data-detail="" /></>,
  chevron_right: <path d="m9.5 5.5 6.5 6.5-6.5 6.5" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  cloud_upload: <path d="M7.5 18.5a4 4 0 0 1-.6-7.9 5.3 5.3 0 0 1 10.3.9 3.5 3.5 0 0 1-.7 7M12 20v-7.5M9 15.3l3-3 3 3" />,
  code: <path d="m8.5 7-5 5 5 5M15.5 7l5 5-5 5" />,
  code_blocks: <path d="m8.5 7-5 5 5 5M15.5 7l5 5-5 5M13.5 5l-3 14" />,
  delete: <path d="M4.5 7h15M9 7V4.3h6V7M6.5 7l.8 13h9.4l.8-13M10.3 11v5.5M13.7 11v5.5" />,
  description: <><path d="M6 3.8h8.2L18 7.6v12.6H6z" /><path d="M9 11h6M9 15h6" data-detail="" /></>,
  devices: <><path d="M12 17H3.5M5 17V6h14v2.5" /><rect x="14.5" y="11" width="6" height="9" rx="1.2" /></>,
  dynamic_feed: <><rect x="4" y="4.5" width="16" height="6" rx="1.5" /><path d="M4 14.5h16M4 19h10" /></>,
  edit: <path d="m4.5 19.5.9-4L16.2 4.7l3.1 3.1L8.5 18.6zM14 7l3 3" />,
  edit_note: <path d="M4 7h12M4 11.5h7M4 16h5M12.5 19.5l.6-2.9 5.6-5.6 2.3 2.3-5.6 5.6z" />,
  email: <><rect x="3.5" y="5.5" width="17" height="13.5" rx="1.8" /><path d="m4 7 8 6 8-6" data-detail="" /></>,
  error: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7.8v5M12 16v.1" data-detail="" /></>,
  expand_less: <path d="m5.5 15 6.5-6.5 6.5 6.5" />,
  expand_more: <path d="m5.5 9 6.5 6.5L18.5 9" />,
  favorite: <path d="M12 19.7 4.9 12.6a4.5 4.5 0 0 1 6.4-6.4l.7.7.7-.7a4.5 4.5 0 0 1 6.4 6.4z" />,
  grid_view: <><rect x="4" y="4" width="6.5" height="6.5" rx="1.2" /><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.2" /><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.2" /><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.2" /></>,
  group: <><circle cx="9" cy="8.5" r="3.4" /><path d="M3 19.5c0-3.4 2.5-5.5 6-5.5s6 2.1 6 5.5zM15.5 5.4a3.4 3.4 0 0 1 0 6.2M17.5 14.3c2.2.7 3.5 2.6 3.5 5.2" /></>,
  group_add: <><circle cx="9.5" cy="8" r="3.7" /><path d="M3 20.2c0-3.7 2.8-6.1 6.5-6.1s6.5 2.4 6.5 6.1zM18.8 7.6v6M15.8 10.6h6" /></>,
  handshake: <path d="m3 8 4-2.5L12 7l5-1.5L21 8v7l-2.5 1M3 8v7l2.5 1 5 4 1.5-.5 1.5.5 5-4M12 7 9 10.5a1.7 1.7 0 0 0 2.5 2.2l1.7-1.5 5.3 4.8" />,
  help: <><circle cx="12" cy="12" r="8.5" /><path d="M9.5 9.7a2.5 2.5 0 1 1 3.7 2.2c-.8.5-1.2.9-1.2 1.8M12 16.5v.1" data-detail="" /></>,
  how_to_reg: <><circle cx="9.5" cy="8" r="3.7" /><path d="M3 20.2c0-3.7 2.8-6.1 6.5-6.1 1.2 0 2.2.2 3.2.7M14.5 18l2.3 2.3 4.2-4.6" /></>,
  image: <><rect x="3.5" y="4.5" width="17" height="15" rx="1.8" /><circle cx="8.7" cy="9.5" r="1.5" /><path d="m4 17.5 5-4.5 3.5 3 3.5-4 4.5 4.5" /></>,
  info: <><circle cx="12" cy="12" r="8.5" /><path d="M12 11.3v5M12 8v.1" data-detail="" /></>,
  insights: <path d="m4 17 5-5.5 3.5 3.5L20 7M15.5 7H20v4.5" />,
  language: <><circle cx="12" cy="12" r="8.5" /><path d="M3.5 12h17M12 3.5c2.4 2.4 3.5 5.2 3.5 8.5s-1.1 6.1-3.5 8.5c-2.4-2.4-3.5-5.2-3.5-8.5s1.1-6.1 3.5-8.5z" /></>,
  link: <path d="M10 14a4 4 0 0 0 5.7 0l3.1-3.1a4 4 0 0 0-5.7-5.7L12 6.3M14 10a4 4 0 0 0-5.7 0l-3.1 3.1a4 4 0 0 0 5.7 5.7l1.1-1.1" />,
  local_fire_department: <path d="M12 3.5c.5 3.5 5.5 5.2 5.5 10.2a5.5 5.5 0 0 1-11 0c0-2 .9-3.4 2-4.7.4 1.3 1 2 1.9 2.4C10.2 8.5 10.5 5.5 12 3.5z" />,
  location_on: <><path d="M12 20.5c-4-4-6.3-7.2-6.3-10.3a6.3 6.3 0 0 1 12.6 0c0 3.1-2.3 6.3-6.3 10.3z" /><circle cx="12" cy="10" r="2.2" /></>,
  lock: <><rect x="5" y="10.5" width="14" height="9.5" rx="1.8" /><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5M12 14.3v2" data-detail="" /></>,
  logout: <path d="M13 4H5v16h8M10 12h10M16.5 8.2 20.2 12l-3.7 3.8" />,
  manage_accounts: <><circle cx="9.5" cy="8" r="3.7" /><path d="M11 14.2a9 9 0 0 0-1.5-.1c-3.7 0-6.5 2.4-6.5 6.1h8" /><circle cx="17.3" cy="17" r="2.3" /><path d="M17.3 13.2v1.5M17.3 19.3v1.5M13.5 17H15M19.6 17h1.5" /></>,
  menu: <path d="M4 8h16M4 16h16" />,
  monitoring: <path d="M4 20h16M6.5 16.5v-4M11 16.5V9M15.5 16.5v-6M20 16.5V5" />,
  notifications: <><path d="M6.2 16.5V11a5.8 5.8 0 0 1 11.6 0v5.5l1.5 1.5H4.7z" /><path d="M10 20.7h4" /></>,
  notifications_off: <path d="M8.2 6.6A5.8 5.8 0 0 1 17.8 11v3.5M17 18H4.7l1.5-1.5V11c0-.7.1-1.3.3-1.9M10 20.7h4M4 4l16 16" />,
  open_in_new: <path d="M13.5 4.5h6v6M19.5 4.5 11 13M17 14v5.5H4.5V7H10" />,
  pause: <path d="M9 5.5v13M15 5.5v13" />,
  payments: <><rect x="3.5" y="6.5" width="17" height="11.5" rx="1.8" /><circle cx="12" cy="12.3" r="2.5" /><path d="M6.7 12.3v.1M17.3 12.3v.1" /></>,
  person: <><circle cx="12" cy="8" r="3.9" /><path d="M5 20.2c0-3.8 3-6.3 7-6.3s7 2.5 7 6.3z" /></>,
  person_add: <><circle cx="9.5" cy="8" r="3.7" /><path d="M3 20.2c0-3.7 2.8-6.1 6.5-6.1s6.5 2.4 6.5 6.1zM18.8 7.6v6M15.8 10.6h6" /></>,
  person_search: <><circle cx="9.5" cy="8" r="3.7" /><path d="M10.5 20.2H3c0-3.7 2.8-6.1 6.5-6.1h.8" /><circle cx="16" cy="16" r="2.9" /><path d="m18.2 18.2 2.6 2.6" /></>,
  photo_camera: <><path d="M4 8h3.7l1.6-2.5h5.4L16.3 8H20v11H4z" /><circle cx="12" cy="13.2" r="3.2" /></>,
  play_arrow: <path d="M8 5.5v13l10.5-6.5z" />,
  psychology: <path d="M12 3.5l2.3 5.2 5.7.6-4.2 3.9 1.1 5.6L12 16l-4.9 2.8 1.1-5.6L4 9.3l5.7-.6z" />,
  radio_button_unchecked: <circle cx="12" cy="12" r="8.5" />,
  rocket_launch: <><path d="M12 2.8c3.4 2.3 4.9 5.6 4.9 9.4v3.9H7.1v-3.9c0-3.8 1.5-7.1 4.9-9.4zM7.1 11.6 4 15v4l3.1-1.9zM16.9 11.6 20 15v4l-3.1-1.9zM12 19v2.2" /><circle cx="12" cy="10" r="1.7" data-detail="" /></>,
  schedule: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7v5.3l3.5 2" data-detail="" /></>,
  school: <path d="M12 5 2.8 9.7 12 14.4l9.2-4.7zM6.5 11.7v4.6c1.5 1.5 3.3 2.2 5.5 2.2s4-.7 5.5-2.2v-4.6M21.2 9.7v5" />,
  search: <><circle cx="10.7" cy="10.7" r="6.2" /><path d="m15.3 15.3 4.9 4.9" /></>,
  send: <path d="M4 5l16.5 7L4 19l2.3-7zM6.3 12H13" />,
  share: <><circle cx="6.5" cy="12" r="2.5" /><circle cx="17" cy="6" r="2.5" /><circle cx="17" cy="18" r="2.5" /><path d="m8.7 10.7 6.1-3.5M8.7 13.3l6.1 3.5" /></>,
  slideshow: <><rect x="3.5" y="4.5" width="17" height="11.5" rx="1.5" /><path d="M12 16v3.5M8.5 20h7M10.5 7.8v5l4-2.5z" /></>,
  sync: <path d="M19.5 11A7.7 7.7 0 0 0 5.7 7.5L4 9.5M4 5v4.5h4.5M4.5 13a7.7 7.7 0 0 0 13.8 3.5l1.7-2M20 19v-4.5h-4.5" />,
  trending_up: <path d="m4 17 5.5-5.5 3.5 3.5L20 8M15 8h5v5" />,
  tune: <path d="M4 7.5h8M18 7.5h2M4 16.5h2M12 16.5h8M15 5v5M9 14v5" />,
  upload: <path d="M12 16V4.5M7.5 8.7 12 4.3l4.5 4.4M4.5 15v4.5h15V15" />,
  verified: <><path d="m12 3 2.3 1.9 3-.2.7 2.9 2.5 1.6-1.1 2.8 1.1 2.8-2.5 1.6-.7 2.9-3-.2L12 21l-2.3-1.9-3 .2-.7-2.9-2.5-1.6 1.1-2.8-1.1-2.8L6 7.6l.7-2.9 3 .2z" /><path d="m8.7 12.2 2.3 2.3 4.3-4.7" data-detail="" /></>,
  visibility: <><path d="M2.8 12C5 8 8.2 6 12 6s7 2 9.2 6c-2.2 4-5.4 6-9.2 6s-7-2-9.2-6z" /><circle cx="12" cy="12" r="2.7" /></>,
  warning: <><path d="M12 4 3 19.5h18z" /><path d="M12 10v4.5M12 16.9v.1" data-detail="" /></>,
  work: <><rect x="3.5" y="7.5" width="17" height="12" rx="1.8" /><path d="M9 7.5V4.8h6v2.7M3.5 13h17" /></>,
  workspace_premium: <><circle cx="12" cy="9.5" r="5.7" /><path d="m8.5 14-1.3 6.5 4.8-2.3 4.8 2.3-1.3-6.5" /></>,
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof ICONS;

export function Icon({ name, filled = false, className = "" }: { name: IconName; filled?: boolean; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`icon ${filled ? "icon-filled" : ""} ${className}`}
    >
      {ICONS[name]}
    </svg>
  );
}
