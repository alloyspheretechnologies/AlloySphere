import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { COMPANY } from "@/lib/company";
import Link from "next/link";
import { createPageMetadata } from "@/lib/seo/config";
import { buildWebPageSchema } from "@/lib/seo/jsonld";
import { JsonLd } from "@/components/seo/json-ld";
import { Breadcrumbs } from "@/components/seo/breadcrumbs";

export const metadata: Metadata = createPageMetadata({
  title: "Contact & Support",
  description:
    "Reach the AlloySphere team for platform support, partnership inquiries, account assistance, or security reporting.",
  path: "/contact",
  keywords: [
    "Contact AlloySphere",
    "AlloySphere support",
    "startup platform help",
  ],
});

export default function ContactPage() {
  return (
    <div className="w-full max-w-[74rem] mx-auto">
      <JsonLd
        data={buildWebPageSchema({
          title: "Contact & Support | AlloySphere",
          description:
            "Contact channels and support information for AlloySphere.",
          path: "/contact",
          type: "ContactPage",
        })}
      />

      <Breadcrumbs
        items={[
          { name: "Home", path: "/" },
          { name: "Contact", path: "/contact" },
        ]}
      />

      <PageHeader
        title="Talk to us"
        lead="Questions about your account, your startup page or a role you applied for? Email us and a person will answer."
      />

      <div className="grid grid-cols-1 gap-5 md:grid-cols-[1.4fr_1fr]">
        <a
          href={`mailto:${COMPANY.supportEmail}`}
          className="group flex min-h-64 flex-col justify-between rounded-3xl bg-sunshine p-7 text-graphite sm:p-10"
        >
          <span className="max-w-[28rem] text-lg leading-relaxed">
            For help with sign-in, profiles, listings, partnerships and anything else.
          </span>
          <span className="break-words text-[clamp(1.25rem,3.1vw,2.1rem)] font-bold tracking-tight underline-offset-8 group-hover:underline">
            {COMPANY.supportEmail.split("@")[0]}@<wbr />{COMPANY.supportEmail.split("@")[1]}
          </span>
        </a>
        <a
          href={`mailto:${COMPANY.securityEmail}`}
          className="group flex min-h-64 flex-col justify-between rounded-3xl bg-graphite p-7 text-cloud sm:p-10"
        >
          <span className="text-lg leading-relaxed text-[#b9bdc5]">
            To report a security problem, a privacy concern or a listing that shouldn&apos;t be here. Tell us how to reproduce it.
          </span>
          <span className="break-words text-xl font-bold tracking-tight underline-offset-8 group-hover:underline">
            {COMPANY.securityEmail.split("@")[0]}@<wbr />{COMPANY.securityEmail.split("@")[1]}
          </span>
        </a>
      </div>

      <p className="mt-12 text-on-surface-variant">
        Looking for something else? See{" "}
        <Link href="/pricing" className="font-semibold text-white underline underline-offset-4">pricing</Link>,{" "}
        <Link href="/insights" className="font-semibold text-white underline underline-offset-4">founder guides</Link> or{" "}
        <Link href="/about" className="font-semibold text-white underline underline-offset-4">who we are</Link>.
      </p>
    </div>
  );
}
