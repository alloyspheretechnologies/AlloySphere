import Link from "next/link";
import type { PublicCohort } from "@/lib/seo/public-data";

function day(value: string): Date {
  return new Date(value.length === 10 ? `${value}T00:00:00+05:30` : value);
}

function shortDate(value: string): string {
  return day(value).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short" });
}

/** The cohort is only advertised while founders can still apply. */
function isOpen(cohort: PublicCohort | null): cohort is PublicCohort {
  if (!cohort?.applications_open) return false;
  return !cohort.apply_by || new Date(`${cohort.apply_by}T23:59:59+05:30`) >= new Date();
}

export function CohortNote({ cohort }: { cohort: PublicCohort | null }) {
  if (!isOpen(cohort)) return null;
  return (
    <p className="mt-3 text-sm text-[#b9bdc5]">
      Founders: {cohort.name} is free{cohort.apply_by ? `. Apply by ${shortDate(cohort.apply_by)}. ` : ". "}
      <Link href="/cohort" className="font-semibold text-sunshine underline underline-offset-4">
        See the programme
      </Link>
    </p>
  );
}

export function CohortBand({ cohort }: { cohort: PublicCohort | null }) {
  if (!isOpen(cohort)) return null;
  const dates = [
    { label: "Apply by", value: cohort.apply_by },
    { label: "Starts", value: cohort.starts_on },
    { label: "Demo day", value: cohort.demo_day_at },
  ].filter((d): d is { label: string; value: string } => Boolean(d.value));

  return (
    <section aria-labelledby="cohort-heading" className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-12">
      <div className="grid overflow-hidden rounded-3xl bg-graphite text-cloud lg:grid-cols-[1.1fr_1fr]">
        <div className="p-7 sm:p-10 lg:p-14">
          <h2 id="cohort-heading" className="display text-[clamp(2rem,4vw,3.4rem)]">
            {cohort.name}
          </h2>
          {cohort.summary && <p className="mt-4 max-w-[34rem] text-[#b9bdc5]">{cohort.summary}</p>}
          <Link
            href="/cohort"
            className="mt-8 inline-flex min-h-12 items-center rounded-lg bg-sunshine px-6 font-semibold text-graphite transition-colors hover:bg-cloud"
          >
            Apply to the cohort
          </Link>
        </div>
        {dates.length > 0 && (
          <dl className="grid content-stretch border-t border-cloud/15 lg:border-l lg:border-t-0">
            {dates.map((d) => (
              <div
                key={d.label}
                className="flex items-baseline justify-between gap-6 border-b border-cloud/15 px-7 py-5 last:border-b-0 sm:px-10 lg:items-center"
              >
                <dt className="text-[#b9bdc5]">{d.label}</dt>
                <dd className="text-3xl font-bold tabular-nums tracking-tight [font-stretch:116%] sm:text-5xl">{shortDate(d.value)}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    </section>
  );
}
