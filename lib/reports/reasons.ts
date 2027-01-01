export const REPORT_KINDS = ["post", "comment", "message", "profile", "startup", "role"] as const;
export type ReportKind = (typeof REPORT_KINDS)[number];

/** `urgent` reasons have a 2-hour limit in the Terms, the rest 24 hours to acknowledge. */
export const REPORT_REASONS = [
  { value: "intimate", label: "Shows someone in a private or sexual way, or an altered image of them", urgent: true },
  { value: "harassment", label: "Harassment, hate or threats", urgent: false },
  { value: "fake", label: "Fake, a scam or pretending to be someone else", urgent: false },
  { value: "illegal", label: "Illegal content, or uses someone's work or name without permission", urgent: false },
  { value: "spam", label: "Spam", urgent: false },
  { value: "other", label: "Something else", urgent: false },
] as const;
export type ReportReason = (typeof REPORT_REASONS)[number]["value"];

export const reasonFor = (value: string) => REPORT_REASONS.find((r) => r.value === value);
export const MAX_REPORT_DETAILS = 2000;
