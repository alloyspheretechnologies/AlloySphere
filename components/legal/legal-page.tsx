import type { ReactNode } from "react";
import Link from "next/link";
import { Breadcrumbs } from "@/components/seo/breadcrumbs";
import { JsonLd } from "@/components/seo/json-ld";
import { buildWebPageSchema } from "@/lib/seo/jsonld";
import { COMPANY, LEGAL_LAST_UPDATED } from "@/lib/company";

export interface LegalSection {
  id: string;
  title: string;
  body: ReactNode;
}

interface LegalPageProps {
  title: string;
  description: string;
  path: string;
  intro: ReactNode;
  sections: LegalSection[];
}

/**
 * Shared layout for long-form legal documents (Terms, Privacy).
 * Renders a header, a table of contents and numbered sections.
 */
export function LegalPage({ title, description, path, intro, sections }: LegalPageProps) {
  return (
    <div className="w-full max-w-[74rem] mx-auto">
      <JsonLd
        data={buildWebPageSchema({
          title: `${title} | ${COMPANY.brandName}`,
          description,
          path,
        })}
      />

      <Breadcrumbs
        items={[
          { name: "Home", path: "/" },
          { name: title, path },
        ]}
      />

      <header className="max-w-[46rem] pb-12 pt-4 sm:pt-8">
        <h1 className="display text-[clamp(2.2rem,5.4vw,4.25rem)]">{title}</h1>
        <p className="mt-4 text-on-surface-variant">Last updated {LEGAL_LAST_UPDATED}</p>
        <div className="mt-6 space-y-3 text-lg leading-relaxed">{intro}</div>
      </header>

      <div className="grid gap-10 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-16">
        <nav aria-label="Contents" className="self-start border-t border-white/20 pt-5 lg:sticky lg:top-24">
          <h2 className="font-semibold">On this page</h2>
          <ol className="mt-3 list-inside list-decimal gap-x-6 text-[15px] text-on-surface-variant sm:columns-2 lg:columns-1">
            {sections.map((s) => (
              <li key={s.id} className="break-inside-avoid">
                <a href={`#${s.id}`} className="inline-block py-2.5 underline-offset-4 hover:text-white hover:underline">
                  {s.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <div className="max-w-[46rem]">
          {sections.map((s, i) => (
            <section
              key={s.id}
              id={s.id}
              aria-labelledby={`${s.id}-heading`}
              className="scroll-mt-24 border-t border-white/20 py-8 first:pt-5"
            >
              <h2 id={`${s.id}-heading`} className="text-xl font-bold sm:text-2xl">
                {i + 1}. {s.title}
              </h2>
              <div className="mt-4 space-y-3 leading-relaxed text-on-surface-variant [&_a]:text-white [&_a]:underline [&_strong]:text-white [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-5">
                {s.body}
              </div>
            </section>
          ))}
        </div>
      </div>

      <p className="mt-6 border-t border-white/20 pt-6 text-on-surface-variant">
        See also{" "}
        <Link href="/terms" className="text-white underline underline-offset-4">Terms of service</Link>,{" "}
        <Link href="/privacy" className="text-white underline underline-offset-4">Privacy policy</Link> and{" "}
        <Link href="/contact" className="text-white underline underline-offset-4">Contact</Link>.
      </p>
    </div>
  );
}

/**
 * Company identification block. Only renders fields that are filled in.
 */
export function CompanyDetails({ className = "" }: { className?: string }) {
  const address = COMPANY.registeredAddress.filter(Boolean);
  return (
    <dl className={`grid grid-cols-1 sm:grid-cols-[180px_1fr] gap-x-4 gap-y-2 text-sm ${className}`}>
      <dt className="text-white font-semibold">Legal name</dt>
      <dd>{COMPANY.legalName}</dd>
      {COMPANY.cin && (
        <>
          <dt className="text-white font-semibold">CIN</dt>
          <dd>{COMPANY.cin}</dd>
        </>
      )}
      {COMPANY.gstin && (
        <>
          <dt className="text-white font-semibold">GSTIN</dt>
          <dd>{COMPANY.gstin}</dd>
        </>
      )}
      {address.length > 0 && (
        <>
          <dt className="text-white font-semibold">Registered office</dt>
          <dd>
            <address className="not-italic">
              {address.map((line) => (
                <span key={line} className="block">
                  {line}
                </span>
              ))}
            </address>
          </dd>
        </>
      )}
      <dt className="text-white font-semibold">Email</dt>
      <dd>
        <a href={`mailto:${COMPANY.supportEmail}`} className="hover:underline">
          {COMPANY.supportEmail}
        </a>
      </dd>
    </dl>
  );
}
