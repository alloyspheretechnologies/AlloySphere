import type { Metadata } from "next";
import Link from "next/link";
import { createPageMetadata } from "@/lib/seo/config";
import { COMPANY } from "@/lib/company";
import { LegalPage, CompanyDetails, type LegalSection } from "@/components/legal/legal-page";

const DESCRIPTION =
  "The terms that govern your use of AlloySphere, the startup ecosystem platform operated by AlloySphere Technologies Private Limited.";

export const metadata: Metadata = createPageMetadata({
  title: "Terms of Service",
  description: DESCRIPTION,
  path: "/terms",
  keywords: ["AlloySphere terms of service", "AlloySphere terms and conditions"],
});

const courts = COMPANY.jurisdictionCity
  ? `the courts at ${COMPANY.jurisdictionCity}, India`
  : "the competent courts in India";

const SECTIONS: LegalSection[] = [
  {
    id: "acceptance",
    title: "Acceptance of these Terms",
    body: (
      <>
        <p>
          By creating an account, signing in, or otherwise using AlloySphere (the
          &ldquo;Platform&rdquo;), you agree to these Terms of Service and to our{" "}
          <Link href="/privacy">Privacy Policy</Link>. If you do not agree, do not use the
          Platform.
        </p>
        <p>
          If you use the Platform on behalf of a startup, company or fund, you confirm that you
          are authorised to accept these Terms on its behalf, and &ldquo;you&rdquo; includes
          that organisation.
        </p>
      </>
    ),
  },
  {
    id: "eligibility",
    title: "Eligibility and accounts",
    body: (
      <>
        <p>
          You must be at least 18 years old and able to enter into a binding contract under
          Indian law to use the Platform.
        </p>
        <ul>
          <li>You sign in using a third-party identity provider such as Google. Keep that account secure.</li>
          <li>Provide accurate profile information and keep it up to date.</li>
          <li>You are responsible for all activity under your account. Tell us promptly at{" "}
            <a href={`mailto:${COMPANY.securityEmail}`}>{COMPANY.securityEmail}</a> if you
            suspect unauthorised use.</li>
          <li>One person may not hold multiple accounts to evade restrictions or misrepresent identity.</li>
        </ul>
      </>
    ),
  },
  {
    id: "service",
    title: "What AlloySphere provides",
    body: (
      <>
        <p>
          AlloySphere is an online platform where founders, talent and investors can publish
          profiles, list startups and opportunities, collaborate in workspaces, exchange
          messages and documents, and request or share pitch information.
        </p>
        <p>
          <strong>We are an intermediary.</strong> We do not employ talent on behalf of
          startups, are not a party to any agreement between users, and do not verify every
          claim users make. Any hiring, equity, co-founder or investment arrangement is solely
          between the users involved.
        </p>
        <p>
          <strong>No investment advice.</strong> Nothing on the Platform is an offer of
          securities, a solicitation to invest, or financial, legal or tax advice.
          AlloySphere is not a stock exchange, broker, investment adviser or crowdfunding
          portal. Do your own due diligence and take independent advice before investing in
          or joining any venture.
        </p>
      </>
    ),
  },
  {
    id: "content",
    title: "Your content",
    body: (
      <>
        <p>
          You keep ownership of the content you post, including profiles, startup pages,
          posts, roadmaps, messages and uploaded documents (&ldquo;Your Content&rdquo;).
        </p>
        <p>
          You grant {COMPANY.legalName} a worldwide, non-exclusive, royalty-free licence to
          host, store, reproduce, display and process Your Content only as needed to operate,
          secure and improve the Platform. Content you mark as public (such as public startup
          profiles, journeys and open roles) may be shown to anyone, including search engines.
        </p>
        <p>
          You confirm that you have the rights to post Your Content and that it does not
          infringe anyone&apos;s rights or breach any confidentiality obligation.
        </p>
      </>
    ),
  },
  {
    id: "conduct",
    title: "Acceptable use",
    body: (
      <>
        <p>You agree not to use the Platform to:</p>
        <ul>
          <li>post false, misleading or fraudulent information about yourself, a startup, a role or an investment;</li>
          <li>host, display or share content that is unlawful, defamatory, obscene, harassing, hateful, or that infringes intellectual property or privacy rights;</li>
          <li>impersonate any person or organisation, or misrepresent an affiliation;</li>
          <li>solicit money or investment through misleading claims, or run any scheme prohibited by law;</li>
          <li>send spam or unsolicited bulk messages;</li>
          <li>scrape, crawl or harvest data from the Platform except through public pages as permitted by our robots.txt;</li>
          <li>upload malware, probe or breach our security, or interfere with the Platform&apos;s operation;</li>
          <li>misuse the AI features to generate unlawful or harmful content; or</li>
          <li>do anything that violates the Information Technology Act, 2000, its rules, or any other applicable law.</li>
        </ul>
        <p>
          We may remove content or restrict accounts that breach these rules, including when
          required to do so under applicable law.
        </p>
      </>
    ),
  },
  {
    id: "ai",
    title: "AI-assisted features",
    body: (
      <p>
        Some features use third-party AI models to generate suggestions or text. AI output can
        be inaccurate or incomplete. Review it before relying on it, and do not submit
        information to AI features that you are not permitted to share.
      </p>
    ),
  },
  {
    id: "ip",
    title: "Our intellectual property",
    body: (
      <p>
        The Platform, including its software, design, logos and the AlloySphere name, is owned
        by {COMPANY.legalName} and protected by law. We grant you a limited, revocable,
        non-transferable licence to use the Platform for its intended purpose. You may not
        copy, modify, reverse engineer or resell any part of it without our written consent.
      </p>
    ),
  },
  {
    id: "fees",
    title: "Fees",
    body: (
      <>
        <p>
          Talent and investor accounts are free. Founders can use a free plan or buy paid plans
          (Founder Pro, Investor-Ready Cohort seats and Job Boosts) at the prices shown on our{" "}
          <a href="/pricing" className="underline">Pricing page</a>. We show the price before you
          pay, and you are never charged without your agreement. Prices are in Indian rupees and
          taxes are added where applicable. Payments are processed by Razorpay; we do not store
          your card or bank details.
        </p>
        <p id="refunds">
          <strong>Cancellations and refunds.</strong> You can cancel Founder Pro at any time from
          Settings or by writing to {COMPANY.supportEmail}; you keep access until the end of the
          period you paid for, and we do not refund part-used periods. A cohort seat is refunded in
          full if you cancel at least 7 days before the cohort starts. A Job Boost is not
          refundable once it is live. If you are charged twice or charged for a failed payment,
          write to us and we will refund it to the original payment method, usually within 5 to 7
          business days.
        </p>
      </>
    ),
  },
  {
    id: "termination",
    title: "Suspension and termination",
    body: (
      <p>
        You may stop using the Platform and delete your account at any time from Settings or by
        writing to us. We may suspend or terminate access if you breach these Terms, if
        required by law, or to protect users or the Platform. Sections that by their nature
        should survive termination (including content licences already exercised, disclaimers,
        limitation of liability, indemnity and governing law) will survive.
      </p>
    ),
  },
  {
    id: "disclaimers",
    title: "Disclaimers",
    body: (
      <p>
        The Platform is provided &ldquo;as is&rdquo; and &ldquo;as available&rdquo;. To the
        extent permitted by law, we disclaim all warranties, express or implied, including
        merchantability, fitness for a particular purpose and non-infringement. We do not
        guarantee that the Platform will be uninterrupted or error-free, or that any user,
        startup, role or investment opportunity is genuine, suitable or successful.
      </p>
    ),
  },
  {
    id: "liability",
    title: "Limitation of liability",
    body: (
      <p>
        To the extent permitted by law, {COMPANY.legalName} will not be liable for any
        indirect, incidental, special, consequential or punitive damages, or for loss of
        profits, data, goodwill or investment, arising from your use of the Platform or your
        dealings with other users. Our total liability for any claim relating to the Platform
        is limited to the greater of the amount you paid us in the 12 months before the claim
        or INR 10,000.
      </p>
    ),
  },
  {
    id: "indemnity",
    title: "Indemnity",
    body: (
      <p>
        You agree to indemnify {COMPANY.legalName} and its directors, employees and agents
        against claims, losses and expenses (including reasonable legal fees) arising from Your
        Content, your breach of these Terms, or your violation of any law or third-party right.
      </p>
    ),
  },
  {
    id: "law",
    title: "Governing law and disputes",
    body: (
      <p>
        These Terms are governed by the laws of India. Subject to the grievance process below,
        {" "}{courts} will have exclusive jurisdiction over any dispute arising out of or in
        connection with these Terms or the Platform.
      </p>
    ),
  },
  {
    id: "grievance",
    title: "Grievances and notices",
    body: (
      <>
        <p>
          In accordance with the Information Technology Act, 2000 and the rules made under it,
          complaints about content or your use of the Platform can be sent to our Grievance
          Officer{COMPANY.grievanceOfficer.name ? `, ${COMPANY.grievanceOfficer.name},` : ""}{" "}
          at{" "}
          <a href={`mailto:${COMPANY.grievanceOfficer.email}`}>
            {COMPANY.grievanceOfficer.email}
          </a>
          . We will acknowledge complaints within 24 hours and aim to resolve them within 15
          days.
        </p>
        <CompanyDetails className="pt-2" />
      </>
    ),
  },
  {
    id: "changes",
    title: "Changes to these Terms",
    body: (
      <p>
        We may update these Terms from time to time. We will change the &ldquo;Last
        updated&rdquo; date above and, for material changes, notify you on the Platform or by
        email. Continuing to use the Platform after changes take effect means you accept them.
      </p>
    ),
  },
];

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of Service"
      description={DESCRIPTION}
      path="/terms"
      intro={
        <p>
          These Terms of Service form an agreement between you and {COMPANY.legalName}{" "}
          (&ldquo;AlloySphere&rdquo;, &ldquo;we&rdquo;, &ldquo;us&rdquo;), a company
          incorporated in {COMPANY.country}, which operates the AlloySphere platform. Please
          read them carefully.
        </p>
      }
      sections={SECTIONS}
    />
  );
}
