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
          <li>We may ask you to confirm your age or identity if we have reason to doubt it.</li>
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
          <strong>What &ldquo;Verified&rdquo; means.</strong> A Verified badge means our team looked
          at the website, LinkedIn profile and any Startup India (DPIIT) number the startup gave us
          on the day we checked. It is not a check of the startup&apos;s finances, claims or legal
          standing, and it is not a recommendation.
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
    id: "fundraising",
    title: "Raising money",
    body: (
      <>
        <p>
          Founders can say they are raising and share fundraising details. The amount, minimum
          ticket, instrument and use of funds are shown only to investors the founder approves for
          their data room.
        </p>
        <ul>
          <li><strong>Founders.</strong> You are responsible for raising money lawfully, including the private placement rules in the Companies Act, 2013 and the rules of the Securities and Exchange Board of India (SEBI). Do not use a public page, post or message on the Platform to offer shares or other securities to the public.</li>
          <li><strong>Investors.</strong> Decide for yourself whether an investment suits you. Startups are high risk and you may lose all the money you invest.</li>
          <li><strong>AlloySphere.</strong> We introduce people. We do not handle investment money, issue or transfer securities, negotiate deals or charge a fee on money raised.</li>
        </ul>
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
          This licence ends when you delete the content or your account, except for copies that
          others already have, routine backups, and anything the law requires us to keep.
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
          <li>share content that is harmful to children, or that knowingly spreads false information;</li>
          <li>share content that threatens the unity, security or sovereignty of India, public order or friendly relations with other countries, or that encourages an offence;</li>
          <li>post AI-made or edited images, audio or video that pass as real or show a person without their consent;</li>
          <li>impersonate any person or organisation, or misrepresent an affiliation;</li>
          <li>solicit money or investment through misleading claims, or run any scheme prohibited by law;</li>
          <li>send spam or unsolicited bulk messages;</li>
          <li>scrape, crawl or harvest data from the Platform, by hand or with an AI app, except through public pages as permitted by our robots.txt;</li>
          <li>upload malware, probe or breach our security, or interfere with the Platform&apos;s operation;</li>
          <li>misuse AI features or a connected AI app to create unlawful, harmful or misleading content, or to get around our limits; or</li>
          <li>do anything that violates the Information Technology Act, 2000, its rules, or any other applicable law.</li>
        </ul>
        <p>
          We may remove content or restrict accounts that breach these rules, including when
          required to do so under applicable law. Breaking the law on the Platform can also lead to
          penalties under the Information Technology Act, 2000 and other laws, and we report
          offences to the authorities where the law requires it. To report content or a user, use the Report link next to it or see{" "}
          <a href="#grievance">Grievances and notices</a>.
        </p>
      </>
    ),
  },
  {
    id: "connected-ai",
    title: "Connected AI apps",
    body: (
      <>
        <p>
          Founders, talent and investors can connect an AI app of their own, such as Claude,
          ChatGPT, Codex or Grok (a &ldquo;Connected AI&rdquo;). Connecting is optional, and the
          Platform works without it. If you connect one:
        </p>
        <ul>
          <li><strong>You are in charge of it.</strong> You allow it to read, for you, the information listed on the page where you choose Allow. You are responsible for what you ask it to do and for keeping your account with its provider secure.</li>
          <li><strong>It is not ours.</strong> Your Connected AI is supplied by a third party under that party&apos;s own terms, prices and privacy policy. We do not control it, endorse it or promise that it will keep working with the Platform. The names of these products belong to their owners.</li>
          <li><strong>Drafts need your approval.</strong> A Connected AI can save drafts of startup updates, roles, replies to applicants, investor pitches and job applications, and can suggest changes to your profile, startup page, posted updates and posted roles. It cannot publish, send, change or delete anything itself. When you approve a draft, it becomes Your Content and your action, as if you had written it yourself, so check it first.</li>
          <li><strong>Be truthful.</strong> Do not approve or publish AI-written claims about traction, revenue, customers, experience or qualifications that are not true.</li>
          <li><strong>Respect other people&apos;s information.</strong> Use what your Connected AI reads about others only for the purpose it was shared for: hiring for the role applied to, applying for a role, or considering a pitch. Do not use it to build a database, to contact people in bulk or to train an AI model. Choose settings with your AI provider that do not allow it to train on that information.</li>
          <li><strong>Limits.</strong> We may limit how much a Connected AI can read or draft, and may disconnect one that harms users or the Platform or breaches these Terms.</li>
        </ul>
        <p>
          You can disconnect an app at any time on the Connect your AI page. It then loses access to
          the Platform, but we cannot delete what its provider has already received.
        </p>
      </>
    ),
  },
  {
    id: "ai-by-role",
    title: "AI for founders, talent and investors",
    body: (
      <>
        <ul>
          <li><strong>Founders.</strong> You make every hiring decision. Read an application yourself before you accept or decline it, do not rely on an AI suggestion or a skill match alone, and do not discriminate unlawfully. When you share a document with an investor, you agree that the investor may read it with their Connected AI. You can see each time a document is opened, and you can revoke access.</li>
          <li><strong>Talent.</strong> Auto-apply is off until you turn it on. If you choose &ldquo;Apply for me&rdquo;, you authorise us to write and send applications in your name, within the match score, role types and weekly limit you set, without asking you each time. You can switch it off at any time and withdraw an application. We do not promise interviews, offers or a particular number of applications. The founder is told when auto-apply sent an application or AI drafted it.</li>
          <li><strong>Investors.</strong> Pitch decks and data-room documents are confidential to you. You may read them with your Connected AI only to consider that startup, and only where its provider keeps them confidential and does not train on them. Reports are private to you. They repeat what the founder states and may be wrong or incomplete. They are not investment advice, a recommendation or due diligence.</li>
        </ul>
        <p>
          AI output can be inaccurate, incomplete or out of date, and match scores and fit checks are
          simple comparisons of the details people entered. To the extent permitted by law, we are
          not responsible for what a Connected AI or its provider does, or for decisions made using
          AI output. Do not give AI features information that you are not permitted to share.
        </p>
      </>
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
          Talent and investor accounts are free. Founders can use a free plan or, when paid plans
          are open, buy Founder Pro, Investor-Ready Cohort seats and Job Boosts at the prices shown
          on our <Link href="/pricing">Pricing page</Link>, which also says whether paid plans are
          open yet. We show the price before you
          pay, and you are never charged without your agreement. Prices are in Indian rupees and
          taxes are added where applicable. Payments are processed by Razorpay; we do not store
          your card or bank details.
        </p>
        <p>
          <strong>Renewal.</strong> Founder Pro renews automatically every month or year, depending
          on the plan you choose, until you cancel. If we change its price, we will tell you before
          your next renewal so that you can cancel first.
        </p>
        <p id="refunds">
          <strong>Cancellations and refunds.</strong> You can cancel Founder Pro at any time by
          writing to{" "}
          <a href={`mailto:${COMPANY.supportEmail}`}>{COMPANY.supportEmail}</a> from the email
          address on your account. There is no cancellation charge. You keep access until the end of
          the period you paid for, and we do not refund part-used periods. A cohort seat is refunded
          in full if you cancel at least 7 days before the cohort starts, or if we cancel the cohort
          or move its dates and you no longer want the seat. A Job Boost is not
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
      <>
      <p>
        You may stop using the Platform and delete your account at any time from Settings or by
        writing to us. Deleting it permanently removes your profile, files, applications and the
        messages you sent, and any startup you own with its team, roles and data room. If you pay
        for Founder Pro, cancel it first.
      </p>
      <p>
        We may suspend or terminate access if you breach these Terms, if required by law, or to
        protect users or the Platform. Unless the law or someone&apos;s safety prevents it, we will
        tell you why, and you can ask our Grievance Officer to review the decision. Sections that by their nature
        should survive termination (including content licences already exercised, disclaimers,
        limitation of liability, indemnity and governing law) will survive.
      </p>
      </>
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
        or INR 10,000. Nothing in these Terms limits liability for fraud or any other liability, or
        any right you have as a consumer, that cannot be limited by law.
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
        connection with these Terms or the Platform. This does not take away any right you have as a
        consumer to complain to a consumer commission.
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
          . Include a link to the content or profile and say what is wrong.
        </p>
        <ul>
          <li>We acknowledge every complaint within 24 hours and resolve it within 7 days.</li>
          <li>Requests to remove unlawful content, such as obscene, harassing, false or impersonating content, are resolved within 36 hours. Intellectual property complaints follow the 7-day limit.</li>
          <li>If the content shows you in a private or sexual way, or impersonates you with altered images, we act within 2 hours of your complaint.</li>
        </ul>
        <p>
          If you disagree with our decision, or we miss these time limits, you can appeal to the
          Grievance Appellate Committee set up by the Government of India within 30 days.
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
        email before they take effect. If you do not agree, you can stop using the Platform and
        delete your account. Continuing to use the Platform after changes take effect means you
        accept them.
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
