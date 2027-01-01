/**
 * Quality checks for a role a founder posts. Mirrors the
 * opportunities_title_quality constraint in migration 00041, plus a few
 * friendlier checks the database can't explain well.
 */

export const ROLE_TITLE_MIN = 4;
export const ROLE_TITLE_MAX = 100;

export interface RoleValidationResult {
  ok: boolean;
  /** Message to show next to the field, written for the founder. */
  error?: string;
}

const FILLER_PREFIX = /^(looking\s+for|hiring|we\s+are\s+hiring|need|wanted|urgent(ly)?)\b[\s:,-]*(an?\s+)?/i;

/** Returns the title with filler like "Looking for" removed and spacing tidied. */
export function tidyRoleTitle(raw: string): string {
  let t = raw.replace(/\s+/g, " ").trim();
  const stripped = t.replace(FILLER_PREFIX, "").trim();
  if (stripped.length >= ROLE_TITLE_MIN) t = stripped;
  // Capitalise the first letter so "backend engineer" reads as a title.
  return t.charAt(0).toUpperCase() + t.slice(1);
}

export function validateRoleTitle(raw: string): RoleValidationResult {
  const t = raw.replace(/\s+/g, " ").trim();
  if (!t) return { ok: false, error: "Add a role title." };
  if (t.length < ROLE_TITLE_MIN) {
    return { ok: false, error: `Use a clear title of at least ${ROLE_TITLE_MIN} characters, like "Backend Engineer".` };
  }
  if (t.length > ROLE_TITLE_MAX) {
    return { ok: false, error: `Keep the title under ${ROLE_TITLE_MAX} characters. Put the details in the description.` };
  }
  if (!/\p{L}{3,}/u.test(t)) {
    return { ok: false, error: "The title needs at least one real word, like \"Designer\" or \"Engineer\"." };
  }
  if (/(.)\1{3,}/.test(t)) {
    return { ok: false, error: "The title has a repeated character. Check for a typo." };
  }
  return { ok: true };
}

/** Same minimum as the drafts an AI app saves (jobPostShape in lib/automation/types.ts). */
export const ROLE_DESCRIPTION_MIN = 30;

export function validateRoleDescription(raw: string): RoleValidationResult {
  const t = raw.replace(/\s+/g, " ").trim();
  if (!t) return { ok: false, error: "Describe the role. Candidates can't judge a role without it." };
  if (t.length < ROLE_DESCRIPTION_MIN || !/\p{L}{3,}/u.test(t) || /(.)\1{5,}/.test(t)) {
    return { ok: false, error: "Say a little more: what they will work on and what they should know. One or two sentences is enough." };
  }
  return { ok: true };
}

/** What a founder confirms before deleting a role. */
export function deleteRoleQuestion(title: string): string {
  return `Delete the role "${title}"? Its applications are deleted too, and anyone still waiting for an answer is told the role was removed. To keep the applications, close the role instead.`;
}

export interface PayInput {
  min: string;
  max: string;
}

export interface ParsedPay {
  ok: boolean;
  error?: string;
  min: number | null;
  max: number | null;
}

function parseAmount(raw: string): number | null | "invalid" {
  const s = raw.replace(/[,\s₹]/g, "").toLowerCase();
  if (!s) return null;
  const m = s.match(/^(\d+(?:\.\d+)?)(k|l|lakh|lpa|cr)?$/);
  if (!m) return "invalid";
  const n = parseFloat(m[1]);
  const unit = m[2];
  const mult = unit === "k" ? 1_000 : unit === "l" || unit === "lakh" || unit === "lpa" ? 100_000 : unit === "cr" ? 10_000_000 : 1;
  return Math.round(n * mult);
}

/** Parses "600000", "6L", "6 lakh" or "25k" into whole rupees. */
export function parsePayRange({ min, max }: PayInput): ParsedPay {
  const a = parseAmount(min);
  const b = parseAmount(max);
  if (a === "invalid" || b === "invalid") {
    return { ok: false, error: "Enter pay as a number, like 600000, 6L or 25k.", min: null, max: null };
  }
  if (a !== null && b !== null && b < a) {
    return { ok: false, error: "The maximum pay must be at least the minimum.", min: null, max: null };
  }
  if ((a ?? 0) > 2_000_000_000 || (b ?? 0) > 2_000_000_000) {
    return { ok: false, error: "That pay figure looks too large. Check the number.", min: null, max: null };
  }
  return { ok: true, min: a, max: b };
}
