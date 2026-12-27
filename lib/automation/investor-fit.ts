/**
 * How well a startup fits an investor's stated preferences. Plain rules, no
 * AI, so the same inputs always give the same answer and each line can be
 * explained. Used by the connector's investor search and by investors' pitch reports.
 */
import { APPROX_INR_PER_USD, approxInr, type FundraisingCurrency } from '@/lib/fundraising';

export interface InvestorPreferences {
  preferred_industries?: string[] | null;
  preferred_stages?: string[] | null;
  /** US dollars, as set in the investor's preferences. */
  check_size_min?: number | string | null;
  check_size_max?: number | string | null;
}

export interface FitStartup {
  industry?: string | null;
  stage?: string | null;
  ask_amount?: number | string | null;
  currency?: FundraisingCurrency | null;
}

export type FitStatus = 'match' | 'miss' | 'unknown';
export interface FitCheck {
  label: 'Sector' | 'Stage' | 'Round size';
  status: FitStatus;
  detail: string;
}

/** "Fintech" and "Fintech / Payments" count as the same sector. */
export function sameSector(a: string | null | undefined, b: string): boolean {
  if (!a?.trim() || !b.trim()) return false;
  const x = a.toLowerCase();
  const y = b.toLowerCase();
  return x === y || x.includes(y) || y.includes(x);
}

const words = (s: string) => (s === 'mvp' ? 'MVP' : s.replace(/_/g, ' '));

export function investorFit(startup: FitStartup, prefs: InvestorPreferences | null | undefined): { checks: FitCheck[]; matches: number; misses: number } {
  const industries = prefs?.preferred_industries ?? [];
  const stages = prefs?.preferred_stages ?? [];
  const min = Number(prefs?.check_size_min) || 0;
  const checks: FitCheck[] = [];

  if (!industries.length) checks.push({ label: 'Sector', status: 'unknown', detail: 'The investor has not set sectors' });
  else if (!startup.industry) checks.push({ label: 'Sector', status: 'unknown', detail: 'The startup has not set a sector' });
  else {
    const hit = industries.find((i) => sameSector(startup.industry, i));
    checks.push(
      hit
        ? { label: 'Sector', status: 'match', detail: `Invests in ${hit}` }
        : { label: 'Sector', status: 'miss', detail: `${startup.industry} is outside ${industries.slice(0, 4).join(', ')}` },
    );
  }

  if (!stages.length) checks.push({ label: 'Stage', status: 'unknown', detail: 'The investor has not set stages' });
  else if (!startup.stage) checks.push({ label: 'Stage', status: 'unknown', detail: 'The startup has not set a stage' });
  else if (stages.includes(startup.stage)) checks.push({ label: 'Stage', status: 'match', detail: `Invests at ${words(startup.stage)} stage` });
  else checks.push({ label: 'Stage', status: 'miss', detail: `${words(startup.stage)} is outside ${stages.map(words).join(', ')}` });

  // A cheque can be smaller than the round, so only a minimum above the whole
  // round rules it out.
  const askInr = startup.ask_amount == null ? null : approxInr(Number(startup.ask_amount), startup.currency ?? 'INR');
  if (!min) checks.push({ label: 'Round size', status: 'unknown', detail: 'The investor has not set a ticket size' });
  else if (askInr === null) checks.push({ label: 'Round size', status: 'unknown', detail: 'The amount is not shared with this investor, or not set' });
  else if (askInr >= min * APPROX_INR_PER_USD) checks.push({ label: 'Round size', status: 'match', detail: 'The smallest ticket fits inside the round' });
  else checks.push({ label: 'Round size', status: 'miss', detail: 'The smallest ticket is bigger than the whole round' });

  return {
    checks,
    matches: checks.filter((c) => c.status === 'match').length,
    misses: checks.filter((c) => c.status === 'miss').length,
  };
}
