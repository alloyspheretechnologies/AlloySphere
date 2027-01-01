import { COHORT_SLUG } from '@/lib/cohort';
import { stageName } from "@/lib/stage";
import type { Metadata } from 'next';
import Link from 'next/link';
import { createPageMetadata } from '@/lib/seo/config';
import { getCohortOverview } from '@/lib/seo/public-data';
import { CohortActions } from '@/components/cohort/cohort-actions';
import { ShareButtons } from '@/components/share/share-buttons';
import { PageHeader } from '@/components/layout/page-header';
import { absoluteUrl } from '@/lib/share';



export async function generateMetadata(): Promise<Metadata> {
  const { cohort } = await getCohortOverview(COHORT_SLUG);
  const open = !!cohort?.applications_open;
  return createPageMetadata({
  title: open ? 'Investor-Ready Cohort 1 – Free 4-week founder program and demo day' : 'Investor-Ready Cohort – Dates to be announced',
  description: open
    ? 'A free 4-week program for early-stage Indian founders: get your profile, metrics and pitch investor-ready, then pitch at an online demo day in front of invited investors.'
    : 'A planned free 4-week program for early-stage Indian founders, ending in an online demo day. It is not taking applications now. New dates will be posted here.',
  path: '/cohort',
  keywords: ['startup cohort India', 'demo day', 'investor ready', 'pre-seed founders', 'AlloySphere cohort'],
  });
}

function formatDate(value: string | null, withTime = false) {
  if (!value) return 'To be announced';
  const d = new Date(value.length === 10 ? `${value}T00:00:00+05:30` : value);
  return d.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    ...(withTime ? { hour: 'numeric', minute: '2-digit' } : {}),
  });
}

const WEEKS = [
  { title: 'Week 1: Story and profile', body: 'Sharpen your one-liner and startup profile so an investor gets it in 30 seconds.' },
  { title: 'Week 2: Metrics that matter', body: 'Pick the 3 to 5 numbers that prove progress, and set up your fundraising profile.' },
  { title: 'Week 3: Deck and data room', body: 'Deck feedback from the AlloySphere team, and a data room investors can open on request.' },
  { title: 'Week 4: Pitch practice', body: 'Practise a 3-minute pitch and the questions investors ask most.' },
];

export default async function CohortPage() {
  const { cohort, stats, lineup } = await getCohortOverview(COHORT_SLUG);

  if (!cohort) {
    return (
      <div className="max-w-2xl mx-auto text-center space-y-4">
        <h1 className="text-3xl font-bold text-white">Investor-Ready Cohort</h1>
        <p className="text-on-surface-variant">The next cohort will be announced soon.</p>
        <Link href="/discover" className="underline">Browse startups meanwhile</Link>
      </div>
    );
  }

  const applyClosed = !cohort.applications_open || (cohort.apply_by && new Date(`${cohort.apply_by}T23:59:59+05:30`) < new Date());
  // Closed with no start date means it was put off, not that founders missed it.
  const postponed = !cohort.applications_open && !cohort.starts_on;
  const seatsLeft = cohort.seats ? Math.max(cohort.seats - stats.accepted, 0) : null;

  return (
    <div className="w-full max-w-[74rem] mx-auto">
      <PageHeader title={cohort.name} lead={cohort.summary}>
        <ShareButtons
          url={absoluteUrl('/cohort')}
          text={`${cohort.name}: a free 4-week program to get investor-ready, ending in an online demo day.`}
        />
      </PageHeader>

      {postponed && (
        <p className="mb-6 text-lg font-semibold">
          {cohort.name} is postponed. New dates will be announced on this page.
        </p>
      )}

      <dl className="grid grid-cols-2 overflow-hidden rounded-3xl bg-graphite text-cloud lg:grid-cols-4">
        {[
          { label: 'Apply by', value: formatDate(cohort.apply_by) },
          { label: 'Starts', value: formatDate(cohort.starts_on) },
          { label: 'Demo day', value: formatDate(cohort.demo_day_at, true) },
          { label: 'Seats', value: seatsLeft === null ? 'Open' : applyClosed ? String(cohort.seats) : `${seatsLeft} of ${cohort.seats} left` },
        ].map((item) => (
          <div key={item.label} className="-mb-px -mr-px border-b border-r border-cloud/15 p-5 sm:p-7">
            <dt className="text-sm text-[#b9bdc5]">{item.label}</dt>
            <dd className="mt-1 text-lg font-semibold leading-snug sm:text-xl">{item.value}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-14 grid gap-12 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:gap-16">
        <section aria-labelledby="weeks-heading">
          <h2 id="weeks-heading" className="text-2xl font-bold sm:text-3xl">Four weeks, then demo day</h2>
          <ol className="mt-6 border-l-2 border-white/20">
            {WEEKS.map((w) => (
              <li key={w.title} className="relative pb-8 pl-7">
                <span aria-hidden="true" className="absolute -left-[9px] top-1.5 h-4 w-4 rounded-full border-2 border-graphite bg-cloud" />
                <h3 className="text-lg font-semibold">{w.title}</h3>
                <p className="mt-1 max-w-[36rem] leading-relaxed text-on-surface-variant">{w.body}</p>
              </li>
            ))}
            <li className="relative pl-7">
              <span aria-hidden="true" className="absolute -left-[13px] top-0.5 h-6 w-6 rounded-full border-2 border-graphite bg-sunshine" />
              <h3 className="text-lg font-semibold">Demo day</h3>
              <p className="mt-1 max-w-[36rem] leading-relaxed text-on-surface-variant">
                Pitch online to invited investors. They get your AlloySphere profile a week before, and can request your data room
                afterwards.
              </p>
            </li>
          </ol>
          {/* Small numbers put founders off, so counts appear once they mean something. */}
          {stats.applied >= 5 && (
            <p className="mt-8 text-on-surface-variant">
              {stats.applied} startups have applied so far
              {stats.investors_attending >= 5 ? `, and ${stats.investors_attending} investors have RSVPed for demo day` : ''}.
            </p>
          )}
        </section>

        <aside className="space-y-4 self-start lg:sticky lg:top-24">
          <CohortActions cohortId={cohort.id} cohortName={cohort.name} applicationsOpen={!applyClosed} postponed={postponed} />
          <p className="text-sm text-on-surface-variant">
            AlloySphere introduces founders to investors. It does not promise funding.
          </p>
        </aside>
      </div>

      {lineup.length > 0 && (
        <section className="mt-16 space-y-4">
          <h2 className="text-2xl font-bold sm:text-3xl">Demo day lineup</h2>
          <div className="grid sm:grid-cols-2 gap-3">
            {lineup.map((s) => (
              <Link key={s.startup_id} href={`/startup/${s.slug}`} className="rounded-xl border border-white/10 p-4 hover:border-white/30 transition-colors">
                <p className="font-semibold text-white">{s.name}</p>
                <p className="text-xs mt-0.5 first-letter:uppercase text-on-surface-variant">{[stageName(s.stage), s.industry].filter(Boolean).join(', ')}</p>
                {s.description && <p className="text-sm mt-2 line-clamp-3 text-on-surface-variant">{s.description}</p>}
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
