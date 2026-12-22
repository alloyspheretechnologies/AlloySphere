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
  hasBio: boolean;
  hasStartup: boolean;
  hasFundraising: boolean;
  documents: number;
  roles: number;
  teamSize: number;
  verificationRequested: boolean;
  cohortApplied: boolean;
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
}

export function founderSteps(f: FounderFacts): ChecklistStep[] {
  return [
    { key: "startup", label: "Create your startup profile", hint: "Name, one line on what you do, stage and sector.", action: "Create it", href: "/startup/create", done: f.hasStartup },
    { key: "fundraising", label: "Fill in your investor profile", hint: "Your ask, traction and 3 to 5 key numbers.", action: "Add your numbers", href: "/workspace/fundraising", done: f.hasFundraising },
    { key: "deck", label: "Upload your pitch deck", hint: "Only investors you approve can open it.", action: "Upload the deck", href: "/workspace/data-room", done: f.documents > 0 },
    { key: "team", label: "Invite a co-founder or teammate", hint: "Investors look at the team first.", action: "Invite someone", href: "/workspace/team", done: f.teamSize > 1 },
    { key: "role", label: "Post your first role with pay", hint: "Roles that show pay get more serious applicants.", action: "Post a role", href: "/workspace/recruitment", done: f.roles > 0 },
    { key: "verify", label: "Get verified", hint: "Website, LinkedIn and DPIIT number, checked by our team.", action: "Request verification", href: "/workspace/settings", done: f.verificationRequested },
    { key: "cohort", label: "Apply to the Investor-Ready Cohort", hint: "Free. Ends with an online demo day.", action: "Apply to the cohort", href: "/cohort", done: f.cohortApplied },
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
    { key: "rsvp", label: "RSVP for Cohort 1 demo day", hint: "See founders pitch, with profiles a week before.", action: "RSVP", href: "/cohort", done: i.rsvped },
  ];
}

export function progress(steps: ChecklistStep[]) {
  const done = steps.filter((s) => s.done).length;
  return { done, total: steps.length, percent: steps.length ? Math.round((done / steps.length) * 100) : 100 };
}
