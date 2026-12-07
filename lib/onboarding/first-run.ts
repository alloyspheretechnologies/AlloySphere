/**
 * First-run checklist steps per role. Pure: the home page loads the facts,
 * this decides what is done. Kept separate so it is easy to test.
 */
export interface ChecklistStep {
  key: string;
  label: string;
  hint: string;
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
    { key: "startup", label: "Create your startup profile", hint: "Name, one line on what you do, stage and sector.", href: "/startup/create", done: f.hasStartup },
    { key: "fundraising", label: "Fill in your investor profile", hint: "Your ask, traction and 3 to 5 key numbers.", href: "/workspace/fundraising", done: f.hasFundraising },
    { key: "deck", label: "Upload your pitch deck", hint: "Only investors you approve can open it.", href: "/workspace/data-room", done: f.documents > 0 },
    { key: "team", label: "Invite a co-founder or teammate", hint: "Investors look at the team first.", href: "/workspace/team", done: f.teamSize > 1 },
    { key: "role", label: "Post your first role with pay", hint: "Roles that show pay get more serious applicants.", href: "/workspace/recruitment", done: f.roles > 0 },
    { key: "verify", label: "Get verified", hint: "Website, LinkedIn and DPIIT number, checked by our team.", href: "/workspace/settings", done: f.verificationRequested },
    { key: "cohort", label: "Apply to the Investor-Ready Cohort", hint: "Free. Ends with an online demo day.", href: "/cohort", done: f.cohortApplied },
  ];
}

export function talentSteps(t: TalentFacts): ChecklistStep[] {
  return [
    { key: "skills", label: "Add at least 3 skills", hint: "Roles are matched to your skills.", href: "/profile", done: t.skills >= 3 },
    { key: "headline", label: "Write a one-line headline", hint: "For example: \"Final-year CSE, builds React apps\".", href: "/profile", done: t.hasHeadline },
    { key: "links", label: "Link your GitHub, LinkedIn or portfolio", hint: "Proof of work beats a long resume.", href: "/profile", done: t.hasLinks },
    { key: "resume", label: "Upload your resume", hint: "Founders see it when you apply.", href: "/profile", done: t.hasResume },
    { key: "save", label: "Save a role you like", hint: "Come back to it before applying.", href: "/jobs", done: t.saved > 0 },
    { key: "apply", label: "Apply to your first role", hint: "One click, and you can track every reply.", href: "/jobs", done: t.applications > 0 },
  ];
}

export function investorSteps(i: InvestorFacts, profileId: string): ChecklistStep[] {
  const mine = `/investor/${profileId}`;
  return [
    { key: "thesis", label: "Write your investment thesis", hint: "Founders read it before requesting an intro.", href: mine, done: i.hasThesis },
    { key: "prefs", label: "Pick your sectors and stages", hint: "Your weekly digest only shows matching startups.", href: mine, done: i.hasPreferences },
    { key: "shortlist", label: "Shortlist a startup", hint: "Track deals from first look to decision.", href: "/discover", done: i.shortlisted > 0 },
    { key: "rsvp", label: "RSVP for Cohort 1 demo day", hint: "See founders pitch, with profiles a week before.", href: "/cohort", done: i.rsvped },
  ];
}

export function progress(steps: ChecklistStep[]) {
  const done = steps.filter((s) => s.done).length;
  return { done, total: steps.length, percent: steps.length ? Math.round((done / steps.length) * 100) : 100 };
}
