/** Formats a role's pay and equity for cards and detail pages. */

export interface CompensationFields {
  salary_min?: number | null;
  salary_max?: number | null;
  salary_currency?: string | null;
  salary_period?: string | null;
  equity_range?: string | null;
  commitment?: string | null;
  /** The founder marked the role as unpaid (migration 00042). */
  pay_unpaid?: boolean | null;
}

function compactInr(n: number): string {
  if (n >= 10_000_000) return `₹${trim(n / 10_000_000)}Cr`;
  if (n >= 100_000) return `₹${trim(n / 100_000)}L`;
  if (n >= 1_000) return `₹${trim(n / 1_000)}k`;
  return `₹${n}`;
}

function trim(n: number): string {
  return (Math.round(n * 10) / 10).toString();
}

function compact(n: number, currency: string): string {
  if (currency === "INR") return compactInr(n);
  try {
    return new Intl.NumberFormat("en", { style: "currency", currency, notation: "compact", maximumFractionDigits: 1 }).format(n);
  } catch {
    return `${currency} ${n}`;
  }
}

/** "₹6L–10L / year", "₹25k / month", "Up to ₹8L / year", or null. */
export function formatSalary(f: CompensationFields): string | null {
  const min = f.salary_min ?? null;
  const max = f.salary_max ?? null;
  if (min === null && max === null) return null;
  const cur = (f.salary_currency || "INR").toUpperCase();
  const period = f.salary_period === "month" ? "month" : "year";
  let range: string;
  if (min !== null && max !== null) range = min === max ? compact(min, cur) : `${compact(min, cur)}–${compact(max, cur).replace(/^₹/, "")}`;
  else if (min !== null) range = `From ${compact(min, cur)}`;
  else range = `Up to ${compact(max as number, cur)}`;
  return `${range} / ${period}`;
}

/** One line for a card: pay, then equity, or an honest "Pay not listed". */
export function compensationSummary(f: CompensationFields): { pay: string | null; equity: string | null; label: string } {
  const pay = formatSalary(f);
  const equityRaw = f.equity_range?.trim() || null;
  const equity = equityRaw ? (/equity/i.test(equityRaw) ? equityRaw : `${equityRaw} equity`) : null;
  const parts = [pay, equity].filter(Boolean) as string[];
  let label = parts.join(" + ");
  if (!label) {
    if (f.commitment === "equity_only") label = "Equity only, amount not listed";
    else if (f.pay_unpaid) label = "Unpaid";
    else label = "Pay not listed";
  } else if (f.pay_unpaid && !pay) {
    label = `Unpaid + ${label}`;
  }
  return { pay, equity, label };
}
