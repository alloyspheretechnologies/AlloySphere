import type { CSSProperties, ReactNode } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { createPageMetadata } from '@/lib/seo/config';
import { buildFaqSchema } from '@/lib/seo/jsonld';
import { JsonLd } from '@/components/seo/json-ld';
import { CheckoutButton } from '@/components/billing/checkout-button';
import { EARLY_FOUNDER_SEATS, FREE_FOUNDER_LIMITS, PLANS, formatInr, isBillingEnabled } from '@/lib/billing/plans';

export const metadata: Metadata = createPageMetadata({
  title: 'Pricing – AlloySphere for Founders, Talent and Investors',
  description:
    'AlloySphere is free for talent and investors. Founders start free and can upgrade to Founder Pro from ₹299 a month, or join an Investor-Ready Cohort with a demo day.',
  path: '/pricing',
  keywords: ['AlloySphere pricing', 'startup platform pricing India', 'founder pro', 'investor ready cohort', 'demo day India'],
});

// Approved brand palette.
const palette = {
  '--price-graphite': '#2B2D31',
  '--price-graphite-2': '#36393F',
  '--price-cloud': '#F5F6F8',
  '--price-muted': '#B9BCC4',
  '--price-sun': '#FFC83D',
} as CSSProperties;

const FAQS = [
  {
    question: 'Is AlloySphere free?',
    answer:
      'Yes. Talent use AlloySphere free forever, investors are free while the community grows, and founders get a free plan with a startup profile, data room, unlimited job posts and AI assists every month.',
  },
  {
    question: 'What does the early founder price mean?',
    answer: `The first ${EARLY_FOUNDER_SEATS} founders who choose Founder Pro monthly pay ${formatInr(PLANS.founder_pro_early_monthly.amountPaise)} a month instead of ${formatInr(PLANS.founder_pro_monthly.amountPaise)}, and keep that price for as long as they stay subscribed.`,
  },
  {
    question: 'What is the Investor-Ready Cohort?',
    answer:
      'A 4-week cohort where founders prepare their profile and pitch together, then pitch at an online demo day in front of invited investors. AlloySphere introduces founders to investors; it does not promise funding.',
  },
  {
    question: 'Does AlloySphere take a cut of the money I raise?',
    answer:
      'No. AlloySphere introduces founders and investors. We never charge a success fee and never handle investment money.',
  },
  {
    question: 'How do I pay and can I cancel?',
    answer:
      'Payments are processed securely by Razorpay using UPI, cards or netbanking. You can cancel Founder Pro at any time and keep access until the end of the period you paid for.',
  },
];

function Check({ children, soon }: { children: ReactNode; soon?: boolean }) {
  return (
    <li className="flex gap-2 text-sm leading-relaxed">
      <span aria-hidden="true" style={{ color: 'var(--price-sun)' }}>✓</span>
      <span>
        {children}
        {soon && (
          <span className="ml-2 text-[10px] uppercase tracking-wider" style={{ color: 'var(--price-muted)' }}>
            Coming soon
          </span>
        )}
      </span>
    </li>
  );
}

const cardClass = 'rounded-2xl p-6 flex flex-col gap-5 border';
const primaryButton =
  'inline-flex w-full items-center justify-center rounded-lg px-4 py-2.5 text-sm font-semibold transition-opacity hover:opacity-90 disabled:opacity-60';
const secondaryButton =
  'inline-flex w-full items-center justify-center rounded-lg px-4 py-2.5 text-sm font-semibold border transition-colors';

export default function PricingPage() {
  const billingEnabled = isBillingEnabled();

  return (
    <div className="w-full max-w-[1100px] mx-auto space-y-14" style={{ ...palette, color: 'var(--price-cloud)' }}>
      <JsonLd data={buildFaqSchema(FAQS)} />

      <header className="text-center space-y-4 max-w-2xl mx-auto">
        <p className="text-xs font-semibold uppercase tracking-[0.2em]" style={{ color: 'var(--price-sun)' }}>
          Pricing
        </p>
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">Start free. Pay only when it gets you closer to investors.</h1>
        <p className="text-base" style={{ color: 'var(--price-muted)' }}>
          Talent and investors use AlloySphere free. Founders get a generous free plan and India-friendly prices when they want more.
        </p>
        {!billingEnabled && (
          <p
            className="inline-block rounded-full px-4 py-1.5 text-xs font-medium"
            style={{ background: 'var(--price-graphite-2)', color: 'var(--price-sun)' }}
          >
            Early access: every plan is free right now. Paid plans open after our first demo day.
          </p>
        )}
      </header>

      <section aria-labelledby="founders-heading" className="space-y-6">
        <h2 id="founders-heading" className="text-xl font-semibold">For founders</h2>
        <div className="grid gap-6 md:grid-cols-3">
          <article className={cardClass} style={{ background: 'var(--price-graphite)', borderColor: 'rgba(245,246,248,0.08)' }}>
            <div>
              <h3 className="text-lg font-semibold">Free</h3>
              <p className="mt-2 text-3xl font-bold">₹0</p>
              <p className="text-xs" style={{ color: 'var(--price-muted)' }}>Forever</p>
            </div>
            <ul className="space-y-2 flex-1">
              <Check>Startup profile and team page</Check>
              <Check>{FREE_FOUNDER_LIMITS.startups} startup with its own data room</Check>
              <Check>Unlimited job posts</Check>
              <Check>Request intros to investors and receive their pitch requests</Check>
              <Check>{FREE_FOUNDER_LIMITS.aiAssistsPerMonth} AI assists a month</Check>
            </ul>
            <Link
              href="/role-selection"
              className={secondaryButton}
              style={{ borderColor: 'var(--price-muted)', color: 'var(--price-cloud)' }}
            >
              Create your startup
            </Link>
          </article>

          <article
            className={`${cardClass} relative`}
            style={{ background: 'var(--price-graphite)', borderColor: 'var(--price-sun)' }}
          >
            <span
              className="absolute -top-3 left-6 rounded-full px-3 py-0.5 text-[11px] font-semibold"
              style={{ background: 'var(--price-sun)', color: 'var(--price-graphite)' }}
            >
              Most popular
            </span>
            <div>
              <h3 className="text-lg font-semibold">Founder Pro</h3>
              <p className="mt-2 text-3xl font-bold">
                {formatInr(PLANS.founder_pro_monthly.amountPaise)}
                <span className="text-sm font-normal" style={{ color: 'var(--price-muted)' }}> / month</span>
              </p>
              <p className="text-xs" style={{ color: 'var(--price-muted)' }}>
                or {formatInr(PLANS.founder_pro_yearly.amountPaise)} a year.{' '}
                <span style={{ color: 'var(--price-sun)' }}>
                  First 100 founders: {formatInr(PLANS.founder_pro_early_monthly.amountPaise)} a month, locked for life.
                </span>
              </p>
            </div>
            <ul className="space-y-2 flex-1">
              <Check>Everything in Free</Check>
              <Check>Unlimited AI deck and pitch assists</Check>
              <Check>More than one startup and data room</Check>
              <Check>See which investors viewed your profile and data room</Check>
              <Check soon>Featured placement in Discover</Check>
            </ul>
            <div className="space-y-2">
              <CheckoutButton
                planCode="founder_pro_monthly"
                label="Get Founder Pro monthly"
                billingEnabled={billingEnabled}
                className={primaryButton}
                style={{ background: 'var(--price-sun)', color: 'var(--price-graphite)' }}
              />
              {billingEnabled && (
                <CheckoutButton
                  planCode="founder_pro_yearly"
                  label={`Pay yearly (${formatInr(PLANS.founder_pro_yearly.amountPaise)})`}
                  billingEnabled={billingEnabled}
                  className={secondaryButton}
                  style={{ borderColor: 'var(--price-muted)', color: 'var(--price-cloud)' }}
                />
              )}
            </div>
          </article>

          <article className={cardClass} style={{ background: 'var(--price-graphite)', borderColor: 'rgba(245,246,248,0.08)' }}>
            <div>
              <h3 className="text-lg font-semibold">Investor-Ready Cohort</h3>
              <p className="mt-2 text-3xl font-bold">
                {formatInr(PLANS.cohort_seat.amountPaise)}
                <span className="text-sm font-normal" style={{ color: 'var(--price-muted)' }}> / cohort</span>
              </p>
              <p className="text-xs" style={{ color: 'var(--price-sun)' }}>Cohort 1 (January 2027) is free</p>
            </div>
            <ul className="space-y-2 flex-1">
              <Check>4 weeks of structured investor prep</Check>
              <Check>Feedback on your pitch deck from the AlloySphere team</Check>
              <Check>A slot at the online demo day with invited investors</Check>
              <Check>Cohort badge on your startup profile</Check>
            </ul>
            <CheckoutButton
              planCode="cohort_seat"
              label="Reserve a cohort seat"
              billingEnabled={billingEnabled}
              className={secondaryButton}
              style={{ borderColor: 'var(--price-muted)', color: 'var(--price-cloud)' }}
            />
          </article>
        </div>

        <p className="text-sm" style={{ color: 'var(--price-muted)' }}>
          Hiring? Boost any job to the top of Jobs and in front of matching talent for{' '}
          <strong style={{ color: 'var(--price-cloud)' }}>{formatInr(PLANS.job_boost.amountPaise)} for 30 days</strong>, from your
          startup&apos;s job list.
        </p>
      </section>

      <section aria-labelledby="others-heading" className="grid gap-6 md:grid-cols-2">
        <h2 id="others-heading" className="sr-only">For talent and investors</h2>
        <article className={cardClass} style={{ background: 'var(--price-graphite)', borderColor: 'rgba(245,246,248,0.08)' }}>
          <div>
            <h3 className="text-lg font-semibold">Talent</h3>
            <p className="mt-2 text-3xl font-bold">Free forever</p>
          </div>
          <ul className="space-y-2 flex-1">
            <Check>Build your profile and portfolio</Check>
            <Check>Roles matched to your skills, with pay where the startup lists it</Check>
            <Check>Apply to every startup role, save roles and track each reply</Check>
            <Check>Join startup workspaces and teams</Check>
          </ul>
          <Link href="/opportunities" className={secondaryButton} style={{ borderColor: 'var(--price-muted)', color: 'var(--price-cloud)' }}>
            Browse opportunities
          </Link>
        </article>

        <article className={cardClass} style={{ background: 'var(--price-graphite)', borderColor: 'rgba(245,246,248,0.08)' }}>
          <div>
            <h3 className="text-lg font-semibold">Investors</h3>
            <p className="mt-2 text-3xl font-bold">Free</p>
            <p className="text-xs" style={{ color: 'var(--price-muted)' }}>
              Investor Pro ({formatInr(PLANS.investor_pro_monthly.amountPaise)} a month) arrives later with saved searches, alerts and early demo day access.
            </p>
          </div>
          <ul className="space-y-2 flex-1">
            <Check>Browse and follow startups</Check>
            <Check>Send pitch requests and request data room access</Check>
            <Check>Invitations to cohort demo days</Check>
          </ul>
          <Link href="/discover" className={secondaryButton} style={{ borderColor: 'var(--price-muted)', color: 'var(--price-cloud)' }}>
            Discover startups
          </Link>
        </article>
      </section>

      <section aria-labelledby="faq-heading" className="space-y-4 max-w-3xl">
        <h2 id="faq-heading" className="text-xl font-semibold">Questions</h2>
        <dl className="space-y-5">
          {FAQS.map((faq) => (
            <div key={faq.question}>
              <dt className="font-medium">{faq.question}</dt>
              <dd className="mt-1 text-sm leading-relaxed" style={{ color: 'var(--price-muted)' }}>{faq.answer}</dd>
            </div>
          ))}
        </dl>
        <p className="text-xs" style={{ color: 'var(--price-muted)' }}>
          Prices are in Indian rupees. Taxes are added where applicable. See our{' '}
          <Link href="/terms" className="underline">Terms</Link> for refunds and cancellations.
        </p>
      </section>
    </div>
  );
}
