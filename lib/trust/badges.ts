/**
 * Startup trust badges (migration 20261207000042). Shared by server pages
 * (via lib/seo/public-data) and client pages (via useStartupBadges).
 */
export interface StartupBadges {
  verified: boolean;
  dpiit: boolean;
  cohortName: string | null;
  /** Median days to the first answer on an application, when 3+ have one. */
  replyDays: number | null;
}

interface BadgeRow { startup_id: string; verified: boolean; dpiit: boolean; cohort_name: string | null }
interface ReplyRow { startup_id: string; decided: number; median_days: number | string | null }

export function mergeBadgeRows(badges: BadgeRow[] | null | undefined, replies: ReplyRow[] | null | undefined): Record<string, StartupBadges> {
  const out: Record<string, StartupBadges> = {};
  const blank = (): StartupBadges => ({ verified: false, dpiit: false, cohortName: null, replyDays: null });
  for (const b of badges ?? []) {
    out[b.startup_id] = { verified: !!b.verified, dpiit: !!b.dpiit, cohortName: b.cohort_name ?? null, replyDays: null };
  }
  for (const r of replies ?? []) {
    const entry = out[r.startup_id] ?? blank();
    const days = r.median_days === null ? null : Number(r.median_days);
    if (Number(r.decided) >= 3 && days !== null && Number.isFinite(days)) entry.replyDays = days;
    out[r.startup_id] = entry;
  }
  return out;
}
