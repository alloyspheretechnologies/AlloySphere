/**
 * First-run checklist steps per role. Pure: the home page loads the facts,
 * this decides what is done. Kept separate so it is easy to test.
 */
export interface ChecklistStep {
  key: string;
  label: string;
  hint: string;
  /** Button text: what happens when you press it. */
  action: string;
  href: string;
  done: boolean;
}

export interface FounderFacts {
  hasStartup: boolean;
  roles: number;
  /** Updates on the public page. */
  updates: number;
  teamSize: number;
}

export interface TalentFacts {
  skills: number;
  hasHeadline: boolean;
  hasLinks: boolean;
  hasResume: boolean;
  saved: number;
  applications: number;
}

export interface InvestorFacts {
  hasThesis: boolean;
  hasPreferences: boolean;
  shortlisted: number;
  rsvped: boolean;
  /** Demo day has a date, so people can RSVP. */
  demoDayOpen: boolean;
}

/** The shortest way to a first teammate. Fundraising, the data room and the cohort keep their own pages. */
export function founderSteps(f: FounderFacts): ChecklistStep[] {
  return [
    { key: "startup", label: "Put your project up", hint: "A name and one line on what it does. It gets its own public page.", action: "Create the page", href: "/startup/create", done: f.hasStartup },
    { key: "role", label: "Say who you need", hint: "One role is enough. Say if it is paid, for equity or unpaid.", action: "Post a role", href: "/workspace/recruitment?new=1", done: f.roles > 0 },
    { key: "update", label: "Show what works so far", hint: "Two lines on your prototype. People join work they can see.", action: "Post an update", href: "/feed?write=1", done: f.updates > 0 },
    { key: "team", label: "Bring in your first teammate", hint: "Share your page, or invite someone you already know.", action: "Invite someone", href: "/workspace/team", done: f.teamSize > 1 },
  ];
}

export function talentSteps(t: TalentFacts): ChecklistStep[] {
  return [
    { key: "skills", label: "Add at least 3 skills", hint: "Roles are matched to your skills.", action: "Add skills", href: "/profile", done: t.skills >= 3 },
    { key: "headline", label: "Write a one-line headline", hint: "For example: \"Final-year CSE, builds React apps\".", action: "Write a headline", href: "/profile", done: t.hasHeadline },
    { key: "links", label: "Link your GitHub, LinkedIn or portfolio", hint: "Proof of work beats a long resume.", action: "Add a link", href: "/profile", done: t.hasLinks },
    { key: "resume", label: "Upload your resume", hint: "Founders see it when you apply.", action: "Upload a resume", href: "/profile", done: t.hasResume },
    { key: "save", label: "Save a role you like", hint: "Come back to it before applying.", action: "Browse roles", href: "/jobs", done: t.saved > 0 },
    { key: "apply", label: "Apply to your first role", hint: "One click, and you can track every reply.", action: "Find a role", href: "/jobs", done: t.applications > 0 },
  ];
}

export function investorSteps(i: InvestorFacts, profileId: string): ChecklistStep[] {
  const mine = `/investor/${profileId}`;
  return [
    { key: "thesis", label: "Write your investment thesis", hint: "Founders read it before requesting an intro.", action: "Write your thesis", href: mine, done: i.hasThesis },
    { key: "prefs", label: "Pick your sectors and stages", hint: "Your weekly digest only shows matching startups.", action: "Pick sectors", href: mine, done: i.hasPreferences },
    { key: "shortlist", label: "Shortlist a startup", hint: "Track deals from first look to decision.", action: "Browse startups", href: "/discover", done: i.shortlisted > 0 },
    // Left out while the cohort is postponed: the step could never be finished.
    ...(i.demoDayOpen || i.rsvped
      ? [{ key: "rsvp", label: "RSVP for demo day", hint: "See founders pitch, with profiles a week before.", action: "RSVP", href: "/cohort", done: i.rsvped }]
      : []),
  ];
}

export function progress(steps: ChecklistStep[]) {
  const done = steps.filter((s) => s.done).length;
  return { done, total: steps.length, percent: steps.length ? Math.round((done / steps.length) * 100) : 100 };
}
