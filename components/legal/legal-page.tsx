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
    <div className="w-full max-w-[900px] mx-auto animate-in fade-in space-y-8">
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

      <header className="glass-panel p-8 sm:p-10 rounded-3xl border border-white/10">
        <span className="text-xs uppercase tracking-wider text-on-surface-variant font-semibold">
          Legal
        </span>
        <h1 className="text-3xl sm:text-4xl font-bold text-white mt-2 mb-3">{title}</h1>
        <p className="text-sm text-on-surface-variant">Last updated: {LEGAL_LAST_UPDATED}</p>
        <div className="mt-6 space-y-3 text-sm sm:text-base text-on-surface-variant leading-relaxed">
          {intro}
        </div>
      </header>

      <nav
        aria-label="Contents"
        className="glass-panel p-6 rounded-2xl border border-white/10"
      >
        <h2 className="text-sm font-semibold uppercase tracking-wider text-white mb-3">
          Contents
        </h2>
        <ol className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-sm list-decimal list-inside text-on-surface-variant">
          {sections.map((s) => (
            <li key={s.id}>
              <a href={`#${s.id}`} className="hover:text-white transition-colors">
                {s.title}
              </a>
            </li>
          ))}
        </ol>
      </nav>

      <div className="space-y-6">
        {sections.map((s, i) => (
          <section
            key={s.id}
            id={s.id}
            aria-labelledby={`${s.id}-heading`}
            className="glass-panel p-6 sm:p-8 rounded-2xl border border-white/10 scroll-mt-28"
          >
            <h2 id={`${s.id}-heading`} className="text-xl font-bold text-white mb-3">
              {i + 1}. {s.title}
            </h2>
            <div className="space-y-3 text-sm sm:text-base text-on-surface-variant leading-relaxed [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-1.5 [&_a]:text-white [&_a]:underline [&_strong]:text-white">
              {s.body}
            </div>
          </section>
        ))}
      </div>

      <p className="text-xs text-on-surface-variant text-center">
        See also{" "}
        <Link href="/terms" className="text-white hover:underline">
          Terms of Service
        </Link>{" "}
        ·{" "}
        <Link href="/privacy" className="text-white hover:underline">
          Privacy Policy
        </Link>{" "}
        ·{" "}
        <Link href="/contact" className="text-white hover:underline">
          Contact
        </Link>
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
