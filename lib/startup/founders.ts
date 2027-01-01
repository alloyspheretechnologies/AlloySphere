/** Founder and co-founder names typed on a startup. The database has the same limits (migration 00050). */
export const MAX_COFOUNDERS = 10;
export const MAX_NAME = 80;

const tidy = (name: string) => name.replace(/\s+/g, " ").trim().slice(0, MAX_NAME).trim();
const key = (name: string) => tidy(name).toLowerCase();

/** What to save: spaces tidied, blanks and repeats dropped. */
export function cleanFounders(founder: string, cofounders: string[]): { founder_name: string | null; cofounder_names: string[] } {
  const seen = new Set([key(founder), ""]);
  const names = cofounders.map(tidy).filter((name) => !seen.has(key(name)) && seen.add(key(name)));
  return { founder_name: tidy(founder) || null, cofounder_names: names.slice(0, MAX_COFOUNDERS) };
}

/** True when someone typed their own name where the company's name goes. */
export function isPersonName(startupName: string, founder: string): boolean {
  return Boolean(key(startupName)) && key(startupName) === key(founder);
}
