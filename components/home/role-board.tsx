import Link from "next/link";
import { compensationSummary } from "@/lib/talent/compensation";
import { ShareButtons } from "@/components/share/share-buttons";
import { absoluteUrl } from "@/lib/share";
import { Ledger, LedgerEmpty, LedgerRow, type Fact } from "./ledger";

export interface FounderBoard {
  /** Null when the startup page is not public, so there is nothing to share. */
  publicPage: { slug: string; name: string } | null;
  /** The founder has started on fundraising. */
  raising: boolean;
  /** The newest ones, for the lists. The counts below cover all of them. */
  roles: any[];
  applications: any[];
  openRoles: number;
  toReview: number;
  /** Investor-readiness score, 0-100. */
  readiness: number;
  investorRequests: number;
  dataRoomRequests: number;
}
export interface TalentBoard {
  applications: any[];
  accepted: number;
  inProgress: number;
  saved: number;
  hasSkills: boolean;
  /** True when the roles are ranked on the person's skills, false when they are the newest. */
  personalised: boolean;
  matches: any[];
  /** Every open role, before leaving out the ones applied to. */
  openRoles: number;
}
export interface InvestorBoard {
  shortlisted: number;
  intros: number;
  startups: any[];
}

const words = (v?: string | null) => (v ?? "").replace(/_/g, " ");
const sentence = (parts: (string | null | undefined)[]) => parts.filter(Boolean).join(", ").replace(/^./, (c) => c.toUpperCase());
const waiting = (a: any) => a.status === "applied" || a.status === "reviewing";

const STATUS: Record<string, string> = { applied: "Sent", reviewing: "Being read", interview: "Interview", accepted: "Accepted", rejected: "Not this time", withdrawn: "Withdrawn" };

export function founderFacts(b: FounderBoard): Fact[] {
  return [
    { count: b.openRoles, one: "open role", many: "open roles", href: "/workspace/recruitment" },
    { count: b.toReview, one: "application to review", many: "applications to review", href: "/workspace/recruitment" },
    ...(b.raising || b.investorRequests ? [{ count: b.investorRequests, one: "investor request to answer", many: "investor requests to answer", href: "/pitch-requests" }] : []),
    ...(b.dataRoomRequests ? [{ count: b.dataRoomRequests, one: "data room request", many: "data room requests", href: "/workspace/data-room" }] : []),
  ];
}
export function talentFacts(b: TalentBoard): Fact[] {
  return [
    { count: b.inProgress, one: "application in progress", many: "applications in progress", href: "/applications" },
    ...(b.accepted ? [{ count: b.accepted, one: "offer accepted", many: "offers accepted", href: "/applications" }] : []),
    { count: b.saved, one: "saved role", many: "saved roles", href: "/jobs" },
  ];
}
export function investorFacts(b: InvestorBoard): Fact[] {
  return [
    { count: b.intros, one: "founder intro to answer", many: "founder intros to answer", href: "/pitch-requests" },
    { count: b.shortlisted, one: "startup on your shortlist", many: "startups on your shortlist", href: "/shortlist" },
  ];
}

const columns = "grid gap-x-12 gap-y-12 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]";

export function FounderLists({ board: b }: { board: FounderBoard }) {
  const applicants = (id: string) => b.applications.filter((a) => (a.opportunity_id ?? a.opportunity?.id) === id).length;
  return (
    <div className={columns}>
      <Ledger title="Open roles" action={{ label: "Post a role", href: "/workspace/recruitment" }}>
        {b.roles.length ? (
          <ul>
            {b.roles.slice(0, 5).map((r) => {
              const n = applicants(r.id);
              return (
                <LedgerRow
                  key={r.id}
                  href="/workspace/recruitment"
                  title={r.title}
                  detail={sentence([words(r.commitment), words(r.location).toLowerCase() === "remote" ? "remote" : r.location, compensationSummary(r).label.toLowerCase()])}
                  side={n ? <span className="font-semibold">{n === 1 ? "1 applicant" : `${n} applicants`}</span> : <span className="text-on-surface-variant">No applicants</span>}
                />
              );
            })}
          </ul>
        ) : (
          <LedgerEmpty>No roles are open. Say who you need, and people with those skills see it.</LedgerEmpty>
        )}
      </Ledger>
      <div className="space-y-12">
        <Ledger title="Latest applicants">
          {b.applications.length ? (
            <ul>
              {b.applications.slice(0, 4).map((a) => (
                <LedgerRow key={a.id} href="/workspace/recruitment" title={a.applicant?.name ?? "Applicant"} detail={a.opportunity?.title} side={waiting(a) ? "To review" : <span className="text-on-surface-variant">{STATUS[a.status] ?? words(a.status)}</span>} />
              ))}
            </ul>
          ) : (
            <LedgerEmpty>
              {b.roles.length ? "Nobody has applied yet. Send your page to classmates and groups who know this kind of work." : "Applicants show up here once you post a role."}
            </LedgerEmpty>
          )}
        </Ledger>
        {b.publicPage && (
          <Ledger title="Your public page" action={{ label: "Open it", href: `/startup/${b.publicPage.slug}` }}>
            <ShareButtons
              className="py-4"
              url={absoluteUrl(`/startup/${b.publicPage.slug}`)}
              text={b.roles.length ? `${b.publicPage.name} is looking for: ${b.roles.slice(0, 3).map((r) => r.title).join(", ")}` : `See what we are building at ${b.publicPage.name}`}
              subject={b.publicPage.name}
            />
          </Ledger>
        )}
        {b.raising && <Ledger title="Investors" action={{ label: "Find investors", href: "/investments" }}>
          <Link href="/workspace/fundraising" className="group block py-4">
            <span className="block text-[17px] font-semibold leading-snug underline-offset-4 group-hover:underline">Your investor profile is {b.readiness}% complete</span>
            <span className="mt-3 block h-1.5 overflow-hidden rounded-full bg-white/12">
              <span className="block h-full rounded-full bg-white" style={{ width: `${b.readiness}%` }} />
            </span>
          </Link>
        </Ledger>}
      </div>
    </div>
  );
}

export function TalentLists({ board: b }: { board: TalentBoard }) {
  return (
    <div className={columns}>
      <Ledger title={b.personalised ? "Roles for you" : "Newest roles"} action={{ label: "See all roles", href: "/jobs" }}>
        {b.matches.length ? (
          <ul>
            {b.matches.map((r) => (
              <LedgerRow
                key={r.id}
                href={`/opportunities/${r.id}`}
                title={r.title}
                detail={sentence([r.startup_name, words(r.commitment), r.matchedSkills?.length ? `you have ${r.matchedSkills.slice(0, 3).join(" and ")}` : null])}
                side={compensationSummary(r).label}
              />
            ))}
          </ul>
        ) : (
          <LedgerEmpty>
            {b.openRoles === 0 ? "No roles are open right now." : "You have applied to every open role."} New ones show up here as startups post them.
          </LedgerEmpty>
        )}
        {!b.hasSkills && (
          <LedgerEmpty>
            <Link href="/profile">Add your skills</Link> and this list is matched to you.
          </LedgerEmpty>
        )}
      </Ledger>
      <Ledger title="Your applications">
        {b.applications.length ? (
          <ul>
            {b.applications.slice(0, 5).map((a) => (
              <LedgerRow key={a.id} href="/applications" title={a.opportunity?.title ?? "Role"} detail={a.startup?.name} side={STATUS[a.status] ?? words(a.status)} />
            ))}
          </ul>
        ) : (
          <LedgerEmpty>Nothing sent yet. When you apply, you can follow every reply from here.</LedgerEmpty>
        )}
      </Ledger>
    </div>
  );
}

export function InvestorLists({ board: b }: { board: InvestorBoard }) {
  return (
    <Ledger title="Startups to look at" action={{ label: "Open deal flow", href: "/discover" }}>
      {b.startups.length ? (
        <ul>
          {b.startups.slice(0, 5).map((s) => (
            <LedgerRow key={s.id} href={`/startup/${s.slug}`} title={s.name} detail={s.description ? <span className="line-clamp-2 max-w-[44rem]">{s.description}</span> : undefined} side={s.industry} />
          ))}
        </ul>
      ) : (
        <LedgerEmpty>No startups are public yet. You will see them here as founders publish their pages.</LedgerEmpty>
      )}
    </Ledger>
  );
}

export function CommunityList({ posts }: { posts: any[] }) {
  if (!posts.length) return null;
  return (
    <Ledger title="From the community" action={{ label: "See all updates", href: "/feed" }}>
      <ul>
        {posts.slice(0, 3).map((p) => (
          <LedgerRow
            key={p.id}
            href="/feed"
            title={p.startup?.name ?? p.author?.name ?? "Update"}
            detail={<span className="line-clamp-2 max-w-[44rem]">{p.content}</span>}
            side={<span className="text-on-surface-variant">{new Date(p.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</span>}
          />
        ))}
      </ul>
    </Ledger>
  );
}
