/**
 * AlloySphere plan catalog: the single source of truth for prices.
 *
 * Approved pricing (Dec 2026), see the "AlloySphere Business Model & Pricing" doc:
 * - Talent: free forever.
 * - Investors: free until 500 active founders, then Investor Pro.
 * - Founders: Free, Founder Pro (₹299 locked for the first 100, then ₹499),
 *   Investor-Ready Cohort (₹1,999 per cohort) and Job Boost (₹499 per job).
 *
 * Amounts are in paise (₹1 = 100 paise), which is what Razorpay expects.
 * The same rows are seeded into `public.plans` by the billing migration;
 * keep both in sync.
 */

export type PlanAudience = 'founder' | 'investor' | 'talent';
export type PlanKind = 'free' | 'subscription' | 'one_time';
export type BillingInterval = 'monthly' | 'yearly';

export type PlanCode =
  | 'founder_free'
  | 'founder_pro_monthly'
  | 'founder_pro_yearly'
  | 'founder_pro_early_monthly'
  | 'cohort_seat'
  | 'job_boost'
  | 'investor_free'
  | 'investor_pro_monthly'
  | 'investor_pro_yearly'
  | 'talent_free';

export interface Plan {
  code: PlanCode;
  name: string;
  audience: PlanAudience;
  kind: PlanKind;
  /** Price in paise. 0 for free plans. */
  amountPaise: number;
  interval?: BillingInterval;
  /** Days of access a one-time purchase grants (e.g. Job Boost = 30). */
  durationDays?: number;
  /** Env var holding the Razorpay plan id, for subscription plans. */
  razorpayPlanEnv?: string;
  /**
   * When false the plan is shown on the pricing page as "coming later"
   * and checkout refuses it, even when billing is switched on.
   */
  purchasable: boolean;
}

/** Number of founders who get Founder Pro at the locked early price. */
export const EARLY_FOUNDER_SEATS = 100;

/** Free-plan limits for founders, enforced only when limits are switched on. */
export const FREE_FOUNDER_LIMITS = {
  /** AI assists (chat or generate calls) per calendar month. */
  aiAssistsPerMonth: 10,
  /** Startups (each with its own data room) a free founder can own. */
  startups: 1,
} as const;

export const PLANS: Record<PlanCode, Plan> = {
  founder_free: {
    code: 'founder_free',
    name: 'Founder Free',
    audience: 'founder',
    kind: 'free',
    amountPaise: 0,
    purchasable: false,
  },
  founder_pro_monthly: {
    code: 'founder_pro_monthly',
    name: 'Founder Pro (monthly)',
    audience: 'founder',
    kind: 'subscription',
    amountPaise: 49_900,
    interval: 'monthly',
    razorpayPlanEnv: 'RAZORPAY_PLAN_FOUNDER_PRO_MONTHLY',
    purchasable: true,
  },
  founder_pro_yearly: {
    code: 'founder_pro_yearly',
    name: 'Founder Pro (yearly)',
    audience: 'founder',
    kind: 'subscription',
    amountPaise: 499_900,
    interval: 'yearly',
    razorpayPlanEnv: 'RAZORPAY_PLAN_FOUNDER_PRO_YEARLY',
    purchasable: true,
  },
  founder_pro_early_monthly: {
    code: 'founder_pro_early_monthly',
    name: 'Founder Pro (early founder, monthly)',
    audience: 'founder',
    kind: 'subscription',
    amountPaise: 29_900,
    interval: 'monthly',
    razorpayPlanEnv: 'RAZORPAY_PLAN_FOUNDER_PRO_EARLY_MONTHLY',
    purchasable: true,
  },
  cohort_seat: {
    code: 'cohort_seat',
    name: 'Investor-Ready Cohort seat',
    audience: 'founder',
    kind: 'one_time',
    amountPaise: 199_900,
    purchasable: true,
  },
  job_boost: {
    code: 'job_boost',
    name: 'Job Boost (30 days)',
    audience: 'founder',
    kind: 'one_time',
    amountPaise: 49_900,
    durationDays: 30,
    purchasable: true,
  },
  investor_free: {
    code: 'investor_free',
    name: 'Verified Investor',
    audience: 'investor',
    kind: 'free',
    amountPaise: 0,
    purchasable: false,
  },
  investor_pro_monthly: {
    code: 'investor_pro_monthly',
    name: 'Investor Pro (monthly)',
    audience: 'investor',
    kind: 'subscription',
    amountPaise: 299_900,
    interval: 'monthly',
    razorpayPlanEnv: 'RAZORPAY_PLAN_INVESTOR_PRO_MONTHLY',
    // Switched on once 500 founders are active.
    purchasable: false,
  },
  investor_pro_yearly: {
    code: 'investor_pro_yearly',
    name: 'Investor Pro (yearly)',
    audience: 'investor',
    kind: 'subscription',
    amountPaise: 2_499_900,
    interval: 'yearly',
    razorpayPlanEnv: 'RAZORPAY_PLAN_INVESTOR_PRO_YEARLY',
    purchasable: false,
  },
  talent_free: {
    code: 'talent_free',
    name: 'Talent',
    audience: 'talent',
    kind: 'free',
    amountPaise: 0,
    purchasable: false,
  },
};

export const FOUNDER_PRO_CODES: PlanCode[] = [
  'founder_pro_monthly',
  'founder_pro_yearly',
  'founder_pro_early_monthly',
];

export function isPlanCode(value: unknown): value is PlanCode {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(PLANS, value);
}

/** Formats paise as an Indian rupee string, e.g. 49900 -> "₹499". */
export function formatInr(amountPaise: number): string {
  const rupees = amountPaise / 100;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: rupees % 1 === 0 ? 0 : 2,
  }).format(rupees);
}

/**
 * Billing master switch. Paid plans stay off until after the free Cohort 1
 * demo day; set NEXT_PUBLIC_BILLING_ENABLED=true to turn checkout on.
 */
export function isBillingEnabled(): boolean {
  return process.env.NEXT_PUBLIC_BILLING_ENABLED === 'true';
}
