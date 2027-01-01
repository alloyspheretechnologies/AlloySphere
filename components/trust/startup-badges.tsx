import { Icon, type IconName } from "@/components/ui/icon";
import type { StartupBadges } from "@/lib/trust/badges";

/** Small trust badges: Verified, DPIIT, cohort, reply speed. Renders nothing when empty. */
export function StartupBadgeRow({
  badges,
  showReply = true,
  className = "",
}: {
  badges: StartupBadges | null | undefined;
  showReply?: boolean;
  className?: string;
}) {
  if (!badges) return null;
  const items: { key: string; icon: IconName; label: string; title: string; tone: string }[] = [];
  if (badges.verified) {
    items.push({
      key: "verified",
      icon: "verified",
      label: "Verified",
      title: "The AlloySphere team checked this startup's website and founder.",
      tone: "border-sky-400/30 bg-sky-400/10 text-sky-200",
    });
  }
  if (badges.dpiit) {
    items.push({
      key: "dpiit",
      icon: "workspace_premium",
      label: "DPIIT recognised",
      title: "DPIIT (Startup India) recognition number checked.",
      tone: "border-graphite bg-graphite text-cloud",
    });
  }
  if (badges.cohortName) {
    items.push({
      key: "cohort",
      icon: "school",
      label: badges.cohortName,
      title: "Selected for an AlloySphere Investor-Ready Cohort.",
      tone: "border-[#FFC83D]/40 bg-[#FFC83D]/10 text-[#FFE39A]",
    });
  }
  if (showReply && badges.replyDays !== null) {
    const days = badges.replyDays <= 1 ? "a day" : `${Math.ceil(badges.replyDays)} days`;
    items.push({
      key: "reply",
      icon: "schedule",
      label: `Replies to applicants within ${days}`,
      title: "Half of this startup's applicants got a first answer within this time.",
      tone: "border-white/15 bg-white/5 text-on-surface-variant",
    });
  }
  if (items.length === 0) return null;
  return (
    <div className={`flex flex-wrap gap-1.5 ${className}`}>
      {items.map((i) => (
        <span
          key={i.key}
          title={i.title}
          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium ${i.tone}`}
        >
          <Icon name={i.icon} className="text-[13px] leading-none" />
          {i.label}
        </span>
      ))}
    </div>
  );
}
