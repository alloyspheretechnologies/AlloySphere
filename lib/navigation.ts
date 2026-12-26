/**
 * Signed-in app navigation, per role. Shared by the side bar, the phone menu and
 * the bottom bar so they never drift apart. A group is one place in the product;
 * its pages are listed only while that group is open.
 */
export type NavIconName =
  | "home" | "startup" | "hiring" | "fundraising" | "messages" | "network" | "ai"
  | "explore" | "shortlist" | "pitches" | "roles" | "applications" | "team";

export interface NavPage {
  label: string;
  href: string;
}

export interface NavGroup {
  icon: NavIconName;
  label: string;
  /** Where the group goes. With `pages`, the first page it opens. */
  href: string;
  pages?: NavPage[];
}

const HOME: NavGroup = { icon: "home", label: "Home", href: "/home" };
const MESSAGES: NavGroup = { icon: "messages", label: "Messages", href: "/messages" };
const AI: NavGroup = { icon: "ai", label: "Connect your AI", href: "/automation" };
const COMMUNITY: NavPage = { label: "Community", href: "/feed" };
const STARTUPS: NavPage = { label: "Startups", href: "/discover" };

const group = (icon: NavIconName, label: string, pages: NavPage[]): NavGroup => ({ icon, label, href: pages[0].href, pages });

/** `manages` is true for a team member who is an owner or admin of the startup they work in. */
export function getNavGroups(role: string | null | undefined, manages = false): NavGroup[] {
  if (role === "founder") {
    return [
      HOME,
      group("startup", "Startup", [
        { label: "Workspace", href: "/workspace" },
        { label: "Tasks", href: "/workspace/tasks" },
        { label: "Public page", href: "/startup" },
        { label: "Team", href: "/workspace/team" },
        { label: "Startup settings", href: "/workspace/settings" },
      ]),
      { icon: "hiring", label: "Hiring", href: "/workspace/recruitment" },
      group("fundraising", "Fundraising", [
        { label: "Investor profile", href: "/workspace/fundraising" },
        { label: "Data room", href: "/workspace/data-room" },
        { label: "Investor requests", href: "/pitch-requests" },
        { label: "Find investors", href: "/investments" },
        { label: "Who viewed you", href: "/workspace/insights" },
      ]),
      MESSAGES,
      group("network", "Network", [{ label: "Investor-Ready Cohort", href: "/cohort" }, STARTUPS, COMMUNITY]),
      AI,
    ];
  }

  const team = group("team", "My team", [
    { label: "Workspace", href: "/workspace" },
    { label: "Tasks", href: "/workspace/tasks" },
    { label: "Team", href: "/workspace/team" },
    ...(manages
      ? [
          { label: "Hiring", href: "/workspace/recruitment" },
          { label: "Investor profile", href: "/workspace/fundraising" },
          { label: "Data room", href: "/workspace/data-room" },
          { label: "Startup settings", href: "/workspace/settings" },
        ]
      : []),
  ]);

  if (role === "investor") {
    return [
      HOME,
      { icon: "explore", label: "Deal flow", href: "/discover" },
      { icon: "shortlist", label: "Shortlist", href: "/shortlist" },
      { icon: "pitches", label: "Pitches and intros", href: "/pitch-requests" },
      ...(manages ? [team] : []),
      MESSAGES,
      group("network", "Network", [{ label: "Demo day", href: "/cohort" }, { label: "Investors", href: "/investments" }, COMMUNITY]),
      AI,
    ];
  }

  // talent (and any profile without a role yet)
  return [
    HOME,
    { icon: "roles", label: "Open roles", href: "/jobs" },
    { icon: "applications", label: "Applications", href: "/applications" },
    team,
    MESSAGES,
    group("network", "Network", [STARTUPS, COMMUNITY]),
    AI,
  ];
}

/** Every address in a role's navigation. */
export function navHrefs(groups: NavGroup[]): string[] {
  return groups.flatMap((g) => (g.pages ? g.pages.map((p) => p.href) : [g.href]));
}

/** Exact-match routes; everything else is active for its sub-pages too. */
const EXACT = new Set(["/home", "/workspace"]);

export function isNavItemActive(pathname: string, href: string): boolean {
  if (EXACT.has(href)) return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}
