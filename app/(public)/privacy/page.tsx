import type { Metadata } from "next";
import Link from "next/link";
import { createPageMetadata } from "@/lib/seo/config";
import { COMPANY } from "@/lib/company";
import { LegalPage, CompanyDetails, type LegalSection } from "@/components/legal/legal-page";

const DESCRIPTION =
  "How AlloySphere Technologies Private Limited collects, uses, shares and protects your personal data, and the rights you have over it.";

export const metadata: Metadata = createPageMetadata({
  title: "Privacy Policy",
  description: DESCRIPTION,
  path: "/privacy",
  keywords: ["AlloySphere privacy policy", "AlloySphere data protection"],
});

const SECTIONS: LegalSection[] = [
  {
    id: "collect",
    title: "Data we collect",
    body: (
      <>
        <p><strong>Information you give us</strong></p>
        <ul>
          <li><strong>Account data</strong> from your sign-in provider (for Google: your name, email address and profile picture).</li>
          <li><strong>Profile data</strong> such as your role (founder, talent or investor), headline, bio, skills, experience, location, links and avatar.</li>
          <li><strong>Startup and opportunity data</strong> such as startup profiles, milestones, roadmaps, tasks, job postings and equity or compensation details you choose to publish.</li>
          <li><strong>Names of co-founders</strong> that a founder adds to a startup page. Add someone only with their permission. Anyone named without it can ask us to remove their name.</li>
          <li><strong>Communications and activity</strong> such as messages, posts, comments, likes, follows, applications and pitch requests.</li>
          <li><strong>Documents</strong> you upload, such as resumes, pitch decks and data-room files.</li>
          <li><strong>Drafts and rules</strong> from AI features you use, such as drafts and private pitch reports your connected AI saves, your auto-apply settings, and which AI apps you connected and when they were last used.</li>
          <li><strong>Reports</strong> you send about content or people, with a copy of what you reported. The person you report is not told who sent it.</li>
          <li><strong>Support requests</strong> and other messages you send us.</li>
        </ul>
        <p><strong>Information collected automatically</strong></p>
        <ul>
          <li>Device and log data such as IP address, browser type, pages visited and timestamps.</li>
          <li>Cookies needed to keep you signed in and remember choices made during sign-up.</li>
          <li>Product usage and error diagnostics, used to understand and fix problems. When an error happens, and on a small sample of other visits, this includes a replay of the visit with text and images hidden.</li>
        </ul>
      </>
    ),
  },
  {
    id: "use",
    title: "How we use your data",
    body: (
      <ul>
        <li>To create and secure your account and authenticate you.</li>
        <li>To provide the Platform: show profiles, match startups with talent and investors, run workspaces, deliver messages and notifications.</li>
        <li>To publish content you mark as public, including to search engines.</li>
        <li>To provide the AI features you choose to use: answering an AI app you connected, and writing auto-apply notes.</li>
        <li>To send service emails, such as notifications and important account notices.</li>
        <li>To monitor performance, fix bugs, prevent fraud and abuse, and keep the Platform secure.</li>
        <li>To comply with legal obligations and respond to lawful requests.</li>
      </ul>
    ),
  },
  {
    id: "basis",
    title: "Consent and legal basis",
    body: (
      <>
        <p>
          We process your personal data on the basis of the consent you give when you create an
          account and use the Platform, and for legitimate uses permitted under the Digital
          Personal Data Protection Act, 2023 (such as complying with law or responding to
          emergencies).
        </p>
        <p>
          You can withdraw consent at any time by deleting your account or contacting us.
          Withdrawal does not affect processing already carried out, and some features will
          stop working without the data they need.
        </p>
      </>
    ),
  },
  {
    id: "visibility",
    title: "What other users can see",
    body: (
      <ul>
        <li><strong>Public:</strong> startup profiles and journeys, open opportunities, and talent profiles only if you opt in to the public directory.</li>
        <li><strong>Investors you approve:</strong> how much a startup is raising, its minimum ticket, instrument and use of funds. Other signed-in members or investors may see the rest of a fundraising profile, depending on the founder&apos;s setting.</li>
        <li><strong>Members of a workspace:</strong> tasks, roadmaps and files inside that workspace.</li>
        <li><strong>People you interact with:</strong> messages, applications and pitch requests are visible to their sender and recipients.</li>
        <li><strong>Private:</strong> data-room documents and settings stay restricted to the people you grant access to.</li>
      </ul>
    ),
  },
  {
    id: "share",
    title: "Who we share data with",
    body: (
      <>
        <p>We do not sell your personal data. We share it only with:</p>
        <ul>
          <li><strong>Service providers</strong> that process data for us under contract: cloud hosting (Vercel), database, authentication and file storage (Supabase), sign-in (Google), transactional email (Resend), error monitoring (Sentry), product analytics (PostHog), and an AI model provider (Google Gemini, or another through the Vercel AI Gateway) when you turn on auto-apply.</li>
          <li><strong>AI apps you connect</strong>, such as Claude, ChatGPT, Codex or Grok. They receive only what you ask them to read, under their own terms. You can disconnect them at any time. See &ldquo;AI apps and your data&rdquo; below.</li>
          <li><strong>Other users</strong>, as described above, according to your choices.</li>
          <li><strong>Authorities</strong>, when required by law or to protect rights, safety and security.</li>
          <li><strong>A successor</strong> in a merger, acquisition or sale of assets, subject to this Policy.</li>
        </ul>
      </>
    ),
  },
  {
    id: "ai",
    title: "AI apps and your data",
    body: (
      <>
        <p>
          Any founder, talent or investor can connect their own AI app. An app can read only what
          the person who connected it may already see:
        </p>
        <ul>
          <li><strong>A founder&apos;s app:</strong> their startup, roles and updates, investor profiles, and the people who applied to their roles, including each applicant&apos;s name, profile, skills and note.</li>
          <li><strong>A talent member&apos;s app:</strong> their own profile and applications, and open roles.</li>
          <li><strong>An investor&apos;s app:</strong> their own preferences and pitches, public startups and fundraising details, and the text of PDF documents a founder shared with them. The founder sees each time a document is opened.</li>
        </ul>
        <p>
          This means that if you apply for a role, pitch an investor or share a document, the person
          who receives it may read it with their AI app. Our <Link href="/terms#connected-ai">Terms</Link>{" "}
          limit what they may use it for. The app&apos;s provider handles what it receives under its
          own privacy policy, may keep it outside India, and we cannot delete it from there.
          Connected apps never receive your password, messages or payment details.
        </p>
        <p>
          <strong>Auto-apply</strong> is off unless you turn it on. When it is on, we send your name,
          headline, bio, location, skills, the note you wrote for it and the role&apos;s description to our AI model
          provider to write each application. On some plans, Google may use what Gemini receives to
          improve its products, and people may review it. Do not put anything confidential in your
          auto-apply note. We do not send pitch decks or data-room documents to our own AI provider.
        </p>
      </>
    ),
  },
  {
    id: "transfers",
    title: "International transfers",
    body: (
      <p>
        Some of our service providers store or process data outside India. Where this happens,
        we transfer data only as permitted under Indian law and rely on providers that apply
        appropriate security safeguards.
      </p>
    ),
  },
  {
    id: "retention",
    title: "How long we keep data",
    body: (
      <p>
        We keep your data while your account is active. When you delete your account, we delete
        or anonymise your personal data within a reasonable period, except where we must keep it
        longer to meet legal obligations, resolve disputes or enforce our agreements. The messages
        you sent are deleted too, except that if someone reported one, we keep the report&apos;s copy for
        as long as we need it to deal with the report or as the law requires. Copies that other people or their AI apps already saved are outside
        our control.
      </p>
    ),
  },
  {
    id: "security",
    title: "Security",
    body: (
      <p>
        We use reasonable security practices, including encryption in transit, server-side
        authentication and database row-level security that restricts each record to the people
        allowed to see it. No system is perfectly secure. If a personal data breach affects you,
        we will notify you and the authorities as required by law. Report vulnerabilities to{" "}
        <a href={`mailto:${COMPANY.securityEmail}`}>{COMPANY.securityEmail}</a>.
      </p>
    ),
  },
  {
    id: "rights",
    title: "Your rights",
    body: (
      <>
        <p>Subject to applicable law, you have the right to:</p>
        <ul>
          <li>download a copy of your data from Settings;</li>
          <li>access a summary of the personal data we hold about you and how it is processed;</li>
          <li>correct, complete or update your data;</li>
          <li>erase your data, including by deleting your account;</li>
          <li>withdraw your consent;</li>
          <li>nominate another person to exercise your rights in the event of death or incapacity; and</li>
          <li>have your grievances addressed.</li>
        </ul>
        <p>
          You can update most information from Settings. For anything else, email{" "}
          <a href={`mailto:${COMPANY.privacyEmail}`}>{COMPANY.privacyEmail}</a>. We may need to
          verify your identity before acting on a request.
        </p>
      </>
    ),
  },
  {
    id: "cookies",
    title: "Cookies",
    body: (
      <p>
        We use essential cookies to keep you signed in and to remember sign-up choices, and may
        use analytics cookies or similar technologies to understand how the Platform is used.
        You can block cookies in your browser, but signing in will not work without essential
        cookies.
      </p>
    ),
  },
  {
    id: "children",
    title: "Children",
    body: (
      <p>
        The Platform is not intended for anyone under 18, and we do not knowingly collect
        personal data from children. If you believe a child has given us personal data, contact
        us and we will delete it.
      </p>
    ),
  },
  {
    id: "grievance",
    title: "Grievance Officer and contact",
    body: (
      <>
        <p>
          Questions, requests or complaints about this Policy or your personal data can be sent
          to our Grievance Officer
          {COMPANY.grievanceOfficer.name ? `, ${COMPANY.grievanceOfficer.name},` : ""} at{" "}
          <a href={`mailto:${COMPANY.grievanceOfficer.email}`}>
            {COMPANY.grievanceOfficer.email}
          </a>
          . We will acknowledge your complaint within 24 hours and resolve it within 7 days. If you are not satisfied with our response, you may approach the Data
          Protection Board of India.
        </p>
        <CompanyDetails className="pt-2" />
      </>
    ),
  },
  {
    id: "changes",
    title: "Changes to this Policy",
    body: (
      <p>
        We may update this Policy from time to time. We will change the &ldquo;Last
        updated&rdquo; date above and, for material changes, notify you on the Platform or by
        email before they take effect. Please also read our <Link href="/terms">Terms of Service</Link>.
      </p>
    ),
  },
];

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      description={DESCRIPTION}
      path="/privacy"
      intro={
        <p>
          This Privacy Policy explains how {COMPANY.legalName} (&ldquo;AlloySphere&rdquo;,
          &ldquo;we&rdquo;, &ldquo;us&rdquo;) handles personal data when you use the AlloySphere
          platform. We act as the Data Fiduciary for that data under India&apos;s Digital
          Personal Data Protection Act, 2023, and follow the Information Technology Act, 2000
          and its rules.
        </p>
      }
      sections={SECTIONS}
    />
  );
}
