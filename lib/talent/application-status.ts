/** Plain-language application status for talent and founders. */

export type AppStatus = "applied" | "reviewing" | "interview" | "accepted" | "rejected" | "withdrawn";

export const STATUS_COPY: Record<AppStatus, { label: string; talent: string }> = {
  applied: { label: "Sent", talent: "Your application reached the team. They haven't opened it yet." },
  reviewing: { label: "In review", talent: "The team is looking at your profile now." },
  interview: { label: "Interview", talent: "They want to talk. Check Messages and reply soon." },
  accepted: { label: "Accepted", talent: "You're on the team. Your startup workspace is open." },
  rejected: { label: "Not selected", talent: "They went another way this time. Keep applying. It's a numbers game early on." },
  withdrawn: { label: "Withdrawn", talent: "You withdrew this application." },
};

/** Days since a date, rounded down. */
export function daysSince(iso: string | null | undefined, now: Date = new Date()): number {
  if (!iso) return 0;
  const ms = now.getTime() - new Date(iso).getTime();
  return Math.max(0, Math.floor(ms / 86_400_000));
}

export function waitingLabel(days: number): string {
  if (days === 0) return "today";
  if (days === 1) return "1 day ago";
  return `${days} days ago`;
}

/** Applications still waiting on the startup (not yet a final answer). */
export function isAwaitingFounder(status: string): boolean {
  return status === "applied" || status === "reviewing";
}

/** An application waiting this many days with no move deserves a nudge. */
export const NUDGE_AFTER_DAYS = 7;

export function needsNudge(app: { status: string; applied_at?: string | null; reviewed_at?: string | null }, now: Date = new Date()): boolean {
  if (!isAwaitingFounder(app.status)) return false;
  return daysSince(app.reviewed_at || app.applied_at, now) >= NUDGE_AFTER_DAYS;
}
