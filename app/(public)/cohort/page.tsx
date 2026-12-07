import type { CSSProperties } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { createPageMetadata } from '@/lib/seo/config';
import { getCohortOverview } from '@/lib/seo/public-data';
import { CohortActions } from '@/components/cohort/cohort-actions';
import { ShareButtons } from '@/components/share/share-buttons';
import { absoluteUrl } from '@/lib/share';

const COHORT_SLUG = 'cohort-1';

export const metadata: Metadata = createPageMetadata({
  title: 'Investor-Ready Cohort 1 – Free 4-week founder program and demo day | AlloySphere',
  description:
    'A free 4-week program for early-stage Indian founders: get your profile, metrics and pitch investor-ready, then pitch at an online demo day in front of invited investors.',
  path: '/cohort',
  keywords: ['startup cohort India', 'demo day', 'investor ready', 'pre-seed founders', 'AlloySphere cohort'],
});

const palette = {
  '--c-cloud': '#F5F6F8',
  '--c-muted': '#B9BCC4',
  '--c-sun': '#FFC83D',
} as CSSProperties;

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
      <div className="max-w-2xl mx-auto text-center space-y-4" style={{ color: 'var(--c-cloud)' }}>
        <h1 className="text-3xl font-bold text-white">Investor-Ready Cohort</h1>
        <p className="text-on-surface-variant">The next cohort will be announced soon.</p>
        <Link href="/discover" className="underline">Browse startups meanwhile</Link>
      </div>
    );
  }

  const applyClosed = !cohort.applications_open || (cohort.apply_by && new Date(`${cohort.apply_by}T23:59:59+05:30`) < new Date());
  const seatsLeft = cohort.seats ? Math.max(cohort.seats - stats.accepted, 0) : null;

  return (
    <div className="w-full max-w-[1000px] mx-auto space-y-12" style={{ ...palette, color: 'var(--c-cloud)' }}>
      <header className="space-y-4">
        <p className="text-xs uppercase tracking-[0.2em]" style={{ color: 'var(--c-sun)' }}>Free · Online · For early-stage founders</p>
        <h1 className="text-3xl md:text-5xl font-bold text-white">{cohort.name}</h1>
        {cohort.summary && <p className="text-lg max-w-2xl" style={{ color: 'var(--c-muted)' }}>{cohort.summary}</p>}
        <p className="text-sm max-w-2xl" style={{ color: 'var(--c-muted)' }}>
          AlloySphere introduces founders to investors. It does not promise funding.
        </p>
        <ShareButtons
          url={absoluteUrl('/cohort')}
          text={`${cohort.name}: a free 4-week program to get investor-ready, ending in an online demo day.`}
        />
      </header>

      <section className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: 'Apply by', value: formatDate(cohort.apply_by) },
          { label: 'Starts', value: formatDate(cohort.starts_on) },
          { label: 'Demo day', value: formatDate(cohort.demo_day_at, true) },
          { label: 'Seats', value: seatsLeft === null ? 'Open' : `${seatsLeft} of ${cohort.seats} left` },
        ].map((item) => (
          <div key={item.label} className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
            <p className="text-xs uppercase tracking-wider" style={{ color: 'var(--c-muted)' }}>{item.label}</p>
            <p className="mt-1 text-sm font-semibold text-white">{item.value}</p>
          </div>
        ))}
      </section>

      <div className="grid md:grid-cols-5 gap-8">
        <section className="md:col-span-3 space-y-4">
          <h2 className="text-xl font-semibold text-white">What happens</h2>
          <ol className="space-y-3">
            {WEEKS.map((w) => (
              <li key={w.title} className="rounded-xl border border-white/10 p-4">
                <p className="font-semibold text-white">{w.title}</p>
                <p className="text-sm mt-1" style={{ color: 'var(--c-muted)' }}>{w.body}</p>
              </li>
            ))}
            <li className="rounded-xl border p-4" style={{ borderColor: 'var(--c-sun)' }}>
              <p className="font-semibold text-white">Demo day</p>
              <p className="text-sm mt-1" style={{ color: 'var(--c-muted)' }}>
                Pitch online to invited investors. They get your AlloySphere profile a week before, and can request your data room afterwards.
              </p>
            </li>
          </ol>
          <p className="text-sm" style={{ color: 'var(--c-muted)' }}>
            {stats.applied} {stats.applied === 1 ? 'startup has' : 'startups have'} applied so far
            {stats.investors_attending > 0 ? `, and ${stats.investors_attending} ${stats.investors_attending === 1 ? 'investor has' : 'investors have'} RSVPed for demo day` : ''}.
          </p>
        </section>

        <aside className="md:col-span-2 space-y-4">
          <CohortActions cohortId={cohort.id} cohortName={cohort.name} applicationsOpen={!applyClosed} />
        </aside>
      </div>

      {lineup.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-xl font-semibold text-white">Demo day lineup</h2>
          <div className="grid sm:grid-cols-2 gap-3">
            {lineup.map((s) => (
              <Link key={s.startup_id} href={`/startup/${s.slug}`} className="rounded-xl border border-white/10 p-4 hover:border-white/30 transition-colors">
                <p className="font-semibold text-white">{s.name}</p>
                <p className="text-xs mt-0.5 capitalize" style={{ color: 'var(--c-muted)' }}>{[s.stage, s.industry].filter(Boolean).join(' · ')}</p>
                {s.description && <p className="text-sm mt-2 line-clamp-3" style={{ color: 'var(--c-muted)' }}>{s.description}</p>}
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
