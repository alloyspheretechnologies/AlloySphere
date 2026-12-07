/**
 * Skill-based role matching for talent. Pure functions so they can run in
 * the browser and in tests.
 */

export interface MatchableRole {
  id: string;
  title?: string | null;
  description?: string | null;
  required_skills?: string[] | null;
  commitment?: string | null;
  created_at?: string | null;
}

export interface TalentSignals {
  skills?: string[] | null;
  /** Free text such as headline or bio; used for light keyword matching. */
  headline?: string | null;
  preferredCommitments?: string[] | null;
}

export interface RoleMatch<T extends MatchableRole> {
  role: T;
  /** 0–100. */
  score: number;
  /** Skills the person has that the role asks for, in the role's wording. */
  matchedSkills: string[];
  /** Skills the role asks for that the person hasn't listed. */
  missingSkills: string[];
}

const ALIASES: Record<string, string> = {
  js: "javascript",
  ts: "typescript",
  reactjs: "react",
  "react.js": "react",
  nextjs: "next.js",
  next: "next.js",
  node: "node.js",
  nodejs: "node.js",
  postgres: "postgresql",
  py: "python",
  ml: "machine learning",
  ai: "artificial intelligence",
  llm: "llms",
  "ui/ux": "ux",
  "ui ux": "ux",
};

export function normalizeSkill(s: string): string {
  const k = s.toLowerCase().trim().replace(/\s+/g, " ");
  return ALIASES[k] ?? k;
}

function words(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .split(/[^a-z0-9+.#]+/)
      .filter((w) => w.length >= 2)
      .map(normalizeSkill)
  );
}

export function scoreRole<T extends MatchableRole>(role: T, talent: TalentSignals): RoleMatch<T> {
  const mine = new Set((talent.skills ?? []).map(normalizeSkill).filter(Boolean));
  const required = (role.required_skills ?? []).filter(Boolean);
  const matchedSkills: string[] = [];
  const missingSkills: string[] = [];
  for (const s of required) (mine.has(normalizeSkill(s)) ? matchedSkills : missingSkills).push(s);

  // Skills named in the title or description count for a little too, so a
  // role with no tagged skills can still match ("React Developer").
  const roleText = words(`${role.title ?? ""} ${role.description ?? ""}`);
  const textHits = [...mine].filter((s) => roleText.has(s) && !matchedSkills.some((m) => normalizeSkill(m) === s));

  let score = 0;
  if (required.length > 0) score += (matchedSkills.length / required.length) * 75;
  score += Math.min(textHits.length, 3) * (required.length > 0 ? 5 : 20);

  const headlineWords = words(talent.headline ?? "");
  const titleWords = words(role.title ?? "");
  if ([...titleWords].some((w) => w.length >= 4 && headlineWords.has(w))) score += 10;

  if (talent.preferredCommitments?.length && role.commitment && talent.preferredCommitments.includes(role.commitment)) {
    score += 10;
  }

  return {
    role,
    score: Math.max(0, Math.min(100, Math.round(score))),
    matchedSkills: [...matchedSkills, ...textHits].slice(0, 6),
    missingSkills,
  };
}

/**
 * Ranks roles for a person. Roles they already applied to are left out.
 * Ties go to the newer role. Returns only roles with some signal when the
 * person has skills; falls back to newest when nothing matches.
 */
export function recommendRoles<T extends MatchableRole>(
  roles: T[],
  talent: TalentSignals,
  opts: { exclude?: Set<string>; limit?: number } = {}
): { matches: RoleMatch<T>[]; personalised: boolean } {
  const limit = opts.limit ?? 3;
  const pool = roles.filter((r) => !opts.exclude?.has(r.id));
  const byNewest = (a: RoleMatch<T>, b: RoleMatch<T>) =>
    new Date(b.role.created_at ?? 0).getTime() - new Date(a.role.created_at ?? 0).getTime();

  const scored = pool.map((r) => scoreRole(r, talent));
  const hasSkills = (talent.skills ?? []).length > 0;
  const positive = scored.filter((m) => m.score > 0).sort((a, b) => b.score - a.score || byNewest(a, b));

  if (hasSkills && positive.length > 0) {
    return { matches: positive.slice(0, limit), personalised: true };
  }
  return { matches: scored.sort(byNewest).slice(0, limit), personalised: false };
}
