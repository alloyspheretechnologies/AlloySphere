import type { ReactNode } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { createPageMetadata } from '@/lib/seo/config';
import { buildFaqSchema } from '@/lib/seo/jsonld';
import { JsonLd } from '@/components/seo/json-ld';
import { CheckoutButton } from '@/components/billing/checkout-button';
import { Faq } from '@/components/layout/faq';
import { PageHeader, outlineButton, primaryButton, sunButton } from '@/components/layout/page-header';
import { EARLY_FOUNDER_SEATS, FREE_FOUNDER_LIMITS, PLANS, formatInr, isBillingEnabled } from '@/lib/billing/plans';

export const metadata: Metadata = createPageMetadata({
  title: 'Pricing – AlloySphere for Founders, Talent and Investors',
  description:
    'AlloySphere is free for talent and investors. Founders start free and can upgrade to Founder Pro from ₹299 a month, or join an Investor-Ready Cohort with a demo day.',
  path: '/pricing',
  keywords: ['AlloySphere pricing', 'startup platform pricing India', 'founder pro', 'investor ready cohort', 'demo day India'],
});

const FAQS = [
  {
    question: 'Is AlloySphere free?',
    answer:
      'Yes. Talent use AlloySphere free forever, investors are free while the community grows, and founders get a free plan with a startup profile, data room and unlimited job posts.',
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
    <li className="flex gap-3 leading-relaxed">
      <svg viewBox="0 0 20 20" aria-hidden="true" className="mt-1 h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.6">
        <path d="m3.5 10.5 4.2 4.2 8.8-9.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span>
        {children}
        {soon && <span className="opacity-70"> (coming soon)</span>}
      </span>
    </li>
  );
}

function Price({ children, per }: { children: ReactNode; per?: string }) {
  return (
    <p className="mt-2 text-5xl font-bold tracking-tight [font-stretch:116%]">
      {children}
      {per && <span className="text-base font-normal tracking-normal opacity-75"> {per}</span>}
    </p>
  );
}

/** One plan per row: what it costs, what you get, what to do. */
const plan = 'grid gap-x-10 gap-y-6 py-9 md:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1.6fr)_13.5rem]';

export default function PricingPage() {
  const billingEnabled = isBillingEnabled();

  return (
    <div className="w-full max-w-[74rem] mx-auto">
      <JsonLd data={buildFaqSchema(FAQS)} />

      <PageHeader
        title="Start free. Pay when it brings investors closer."
        lead="Talent and investors use AlloySphere free. Founders get a full free plan, and fair prices in rupees when they want more."
      />
      {!billingEnabled && (
        <p className="-mt-4 mb-10 inline-block rounded-lg bg-sunshine px-4 py-3 font-semibold text-graphite sm:-mt-6">
          Early access: every plan is free right now. Paid plans open after our first demo day.
        </p>
      )}

      <section aria-labelledby="founders-heading">
        <h2 id="founders-heading" className="text-3xl font-bold sm:text-4xl">For founders</h2>
        <div className="mt-6 border-t-2 border-white">
          <article className={plan}>
            <div>
              <h3 className="text-2xl font-semibold">Free</h3>
              <Price>₹0</Price>
              <p className="mt-2 text-sm text-on-surface-variant">For as long as you like</p>
            </div>
            <ul className="space-y-3">
              <Check>Startup profile and team page</Check>
              <Check>{FREE_FOUNDER_LIMITS.startups} startup with its own data room</Check>
              <Check>Unlimited job posts</Check>
              <Check>Request intros to investors and receive their pitch requests</Check>
            </ul>
            <Link href="/role-selection" className={`${outlineButton} w-full self-start md:col-start-2 md:w-auto md:justify-self-start lg:col-start-3 lg:w-full`}>
              Create your startup
            </Link>
          </article>

          <article className={`${plan} -mx-5 rounded-[28px] bg-graphite px-5 text-cloud sm:-mx-8 sm:px-8 lg:-mx-10 lg:px-10`}>
            <div>
              <h3 className="text-2xl font-semibold">Founder Pro</h3>
              <Price per="a month">{formatInr(PLANS.founder_pro_monthly.amountPaise)}</Price>
              <p className="mt-2 text-sm text-[#b9bdc5]">
                Or {formatInr(PLANS.founder_pro_yearly.amountPaise)} a year.{' '}
                <span className="font-semibold text-sunshine">
                  The first {EARLY_FOUNDER_SEATS} founders pay {formatInr(PLANS.founder_pro_early_monthly.amountPaise)} a month for as
                  long as they stay subscribed.
                </span>
              </p>
            </div>
            <ul className="space-y-3">
              <Check>Everything in Free</Check>
              <Check>More than one startup and data room</Check>
              <Check>See which investors viewed your profile and data room</Check>
              <Check soon>Featured placement in Discover</Check>
            </ul>
            <div className="space-y-2 md:col-start-2 lg:col-start-3">
              <CheckoutButton
                planCode="founder_pro_monthly"
                label="Get Founder Pro monthly"
                billingEnabled={billingEnabled}
                className={`${sunButton} w-full`}
              />
              {billingEnabled && (
                <CheckoutButton
                  planCode="founder_pro_yearly"
                  label={`Pay yearly (${formatInr(PLANS.founder_pro_yearly.amountPaise)})`}
                  billingEnabled={billingEnabled}
                  className="inline-flex min-h-12 w-full items-center justify-center rounded-lg border border-cloud/35 px-6 text-[15px] font-semibold text-cloud transition-colors hover:border-cloud disabled:opacity-60"
                />
              )}
            </div>
          </article>

          <article className={plan}>
            <div>
              <h3 className="text-2xl font-semibold">Investor-Ready Cohort</h3>
              <Price per="a cohort">{formatInr(PLANS.cohort_seat.amountPaise)}</Price>
              <p className="mt-2 text-sm font-semibold">
                <span className="rounded bg-sunshine px-1.5 py-0.5 text-graphite">Cohort 1 is free, dates to be announced</span>
              </p>
            </div>
            <ul className="space-y-3">
              <Check>4 weeks of structured investor prep</Check>
              <Check>Feedback on your pitch deck from the AlloySphere team</Check>
              <Check>A slot at the online demo day with invited investors</Check>
              <Check>Cohort badge on your startup profile</Check>
            </ul>
            <CheckoutButton
              planCode="cohort_seat"
              label="Reserve a cohort seat"
              billingEnabled={billingEnabled}
              className={`${outlineButton} w-full self-start md:col-start-2 md:w-auto md:justify-self-start lg:col-start-3 lg:w-full`}
            />
          </article>
        </div>
        <p className="mt-6 text-on-surface-variant">
          Hiring? Boost any job to the top of Jobs and in front of matching talent for{' '}
          <strong className="text-white">{formatInr(PLANS.job_boost.amountPaise)} for 30 days</strong>, from your startup&apos;s job
          list.
        </p>
      </section>

      <section aria-labelledby="others-heading" className="mt-20">
        <h2 id="others-heading" className="text-3xl font-bold sm:text-4xl">For talent and investors</h2>
        <div className="mt-6 grid border-y border-white/20 md:grid-cols-2 md:divide-x md:divide-white/20">
          <article className="flex flex-col gap-5 py-8 md:pr-10">
            <div>
              <h3 className="text-xl font-semibold">Talent</h3>
              <Price>Free forever</Price>
            </div>
            <ul className="flex-1 space-y-3">
              <Check>Build your profile and portfolio</Check>
              <Check>Roles matched to your skills, with pay where the startup lists it</Check>
              <Check>Apply to every startup role, save roles and track each reply</Check>
              <Check>Join startup workspaces and teams</Check>
            </ul>
            <Link href="/opportunities" className={`${primaryButton} self-start`}>
              Browse open roles
            </Link>
          </article>
          <article className="flex flex-col gap-5 border-t border-white/20 py-8 md:border-t-0 md:pl-10">
            <div>
              <h3 className="text-xl font-semibold">Investors</h3>
              <Price>Free</Price>
            </div>
            <ul className="flex-1 space-y-3">
              <Check>Browse and follow startups</Check>
              <Check>Send pitch requests and request data room access</Check>
              <Check>Invitations to cohort demo days</Check>
            </ul>
            <p className="text-sm text-on-surface-variant">
              Investor Pro ({formatInr(PLANS.investor_pro_monthly.amountPaise)} a month) comes later, with saved searches, alerts and
              early demo day access.
            </p>
            <Link href="/discover" className={`${primaryButton} self-start`}>
              Browse startups
            </Link>
          </article>
        </div>
      </section>

      <section aria-labelledby="faq-heading" className="mt-20">
        <h2 id="faq-heading" className="text-3xl font-bold sm:text-4xl">Questions about paying</h2>
        <Faq items={FAQS} />
        <p className="mt-6 text-sm text-on-surface-variant">
          Prices are in Indian rupees. Taxes are added where applicable. See our{' '}
          <Link href="/terms" className="underline underline-offset-4">Terms</Link> for refunds and cancellations.
        </p>
      </section>
    </div>
  );
}
