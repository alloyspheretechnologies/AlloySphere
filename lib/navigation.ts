/**
 * Signed-in app navigation, per role. Shared by the desktop side nav and the
 * mobile drawer so the two never drift apart.
 */
export interface NavItem {
  icon: string;
  label: string;
  href: string;
}

export interface NavSection {
  title: string;
  items: NavItem[];
}

const HOME: NavItem = { icon: "home", label: "Home", href: "/home" };
const DISCOVER: NavItem = { icon: "explore", label: "Discover Startups", href: "/discover" };
const MESSAGES: NavItem = { icon: "chat", label: "Messages", href: "/messages" };
const PITCHES: NavItem = { icon: "handshake", label: "Pitch Requests", href: "/pitch-requests" };
const WORKSPACE: NavItem = { icon: "grid_view", label: "Workspace", href: "/workspace" };
const COMMUNITY: NavItem = { icon: "dynamic_feed", label: "Community", href: "/feed" };
const INVESTORS: NavItem = { icon: "account_balance_wallet", label: "Investors", href: "/investments" };
const COHORT: NavItem = { icon: "school", label: "Investor-Ready Cohort", href: "/cohort" };
const ASSISTANT: NavItem = { icon: "auto_awesome", label: "AI Assistant", href: "/assistant" };
const AUTOMATION: NavItem = { icon: "bolt", label: "AI Automation", href: "/automation" };

export function getNavSections(role: string | null | undefined): NavSection[] {
  if (role === "founder") {
    return [
      {
        title: "Core",
        items: [
          HOME,
          { icon: "rocket_launch", label: "My Startup", href: "/startup" },
          WORKSPACE,
          { icon: "work", label: "Hiring", href: "/workspace/recruitment" },
          MESSAGES,
          ASSISTANT,
          AUTOMATION,
        ],
      },
      {
        title: "Fundraising",
        items: [
          { icon: "monitoring", label: "Investor Profile", href: "/workspace/fundraising" },
          { icon: "visibility", label: "Who Viewed You", href: "/workspace/insights" },
          { icon: "folder_shared", label: "Data Room", href: "/workspace/data-room" },
          { ...PITCHES, label: "Investor Requests" },
          { ...INVESTORS, label: "Find Investors" },
        ],
      },
      { title: "Network", items: [COHORT, DISCOVER, COMMUNITY] },
    ];
  }

  if (role === "investor") {
    return [
      {
        title: "Core",
        items: [
          HOME,
          { ...DISCOVER, label: "Deal Flow" },
          { icon: "bookmarks", label: "Shortlist", href: "/shortlist" },
          { ...PITCHES, label: "Pitches & Intros" },
          MESSAGES,
          ASSISTANT,
          AUTOMATION,
        ],
      },
      { title: "Network", items: [{ ...COHORT, label: "Demo Day" }, { ...INVESTORS, label: "Investor Network" }, COMMUNITY] },
    ];
  }

  // talent (and any profile without a role yet)
  return [
    {
      title: "Core",
      items: [
        HOME,
        { icon: "work", label: "Opportunities", href: "/jobs" },
        { icon: "description", label: "My Applications", href: "/applications" },
        { ...WORKSPACE, label: "My Team" },
        MESSAGES,
        ASSISTANT,
        AUTOMATION,
      ],
    },
    { title: "Network", items: [DISCOVER, COMMUNITY] },
  ];
}

/** Exact-match routes; everything else is active for its sub-pages too. */
const EXACT = new Set(["/home", "/workspace"]);

export function isNavItemActive(pathname: string, href: string): boolean {
  if (EXACT.has(href)) return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}
