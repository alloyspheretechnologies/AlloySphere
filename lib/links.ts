/**
 * Web addresses people type into forms ("mysite.com", "https://…").
 *
 * cleanLink returns the address to save, null when the field is empty, and
 * undefined when the text isn't a web address, so the form can say so.
 */
export function cleanLink(value: string | null | undefined): string | null | undefined {
  const typed = (value ?? "").trim();
  if (!typed) return null;
  if (/\s/.test(typed) || typed.length > 500) return undefined;
  const address = /^[a-z][a-z0-9+.-]*:/i.test(typed) && !/^[^/:]+\.[^/:]+:\d/.test(typed) ? typed : `https://${typed}`;
  try {
    const url = new URL(address);
    if (url.protocol !== "http:" && url.protocol !== "https:") return undefined;
    if (url.username || url.password) return undefined;
    if (!/^[^.]+(\.[^.]+)+$/.test(url.hostname)) return undefined;
    return address;
  } catch {
    return undefined;
  }
}

/** The href for a saved address. Older rows can hold text that isn't one: those get no link. */
export function linkHref(value: string | null | undefined): string | undefined {
  return cleanLink(value) ?? undefined;
}

export const LINK_HELP = "Use a full web address, like https://example.com.";
