"use client";

import { AppHeader } from "@/components/layout/app-header";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { profileService } from "@/lib/services/profile.service";
import { ApprovalInbox } from "./approval-inbox";
import { AutoApplySettings } from "./auto-apply-settings";
import { ConnectCard } from "./connect-card";

const INTRO: Record<string, string> = {
  founder: "Bring the AI you already use. It drafts updates, roles, applicant replies, pitches, and changes to your pages. Nothing goes out or changes until you approve it here.",
  talent: "Bring the AI you already use to find roles, draft applications and improve your profile, or let auto-apply apply by your rules. You can stop either one any time.",
  investor: "Bring the AI you already use. It reads your pitches and shared decks and saves private reports: what is stated, what is checked and what is missing. It can also suggest changes to your profile, for you to approve here.",
};

const BY_HAND: Record<string, { href: string; label: string }[]> = {
  founder: [
    { href: "/startup", label: "Post an update" },
    { href: "/workspace/recruitment", label: "Post a role or review applicants" },
    { href: "/investments", label: "Pitch an investor" },
  ],
  talent: [
    { href: "/jobs", label: "Browse and apply to roles" },
    { href: "/applications", label: "My applications" },
  ],
  investor: [
    { href: "/pitch-requests", label: "Read pitches" },
    { href: "/discover", label: "Browse deal flow" },
  ],
};

export function AutomationHub() {
  const [profile, setProfile] = useState<{ id: string; role: string } | null>(null);
  const [failed, setFailed] = useState(false);
  // Changes when auto-apply adds drafts, so the inbox reloads.
  const [version, setVersion] = useState(0);
  const refresh = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    profileService
      .getCurrentProfile()
      .then(({ data }) => (data ? setProfile({ id: data.id, role: data.role }) : setFailed(true)))
      .catch(() => setFailed(true));
  }, []);

  if (failed) return <p className="text-sm text-on-surface-variant py-20 text-center">Could not load your account. Please refresh the page.</p>;
  if (!profile)
    return (
      <div className="flex items-center justify-center py-20" role="status" aria-label="Loading">
        <div className="w-8 h-8 border-2 border-white/20 border-t-white rounded-full animate-spin" />
      </div>
    );

  const { role } = profile;
  return (
    <div className="w-full max-w-[1000px] space-y-6 pb-12">
      <AppHeader
        title="Connect your AI"
        lead={INTRO[role] ?? INTRO.talent}
        art="connect"
        className=""
      />

      <ApprovalInbox key={version} profileId={profile.id} role={role} />
      <ConnectCard role={role} />
      {role === "talent" && <AutoApplySettings profileId={profile.id} onDrafts={refresh} />}

      <section className="glass-panel rounded-2xl border border-white/10 p-5 sm:p-6">
        <h2 className="text-base font-bold text-white">Prefer to do it yourself?</h2>
        <p className="text-sm text-on-surface-variant mt-1">Everything works without AI. You never need to connect or switch on anything.</p>
        <div className="flex flex-wrap gap-2 mt-4">
          {(BY_HAND[role] ?? BY_HAND.talent).map((l) => (
            <Link key={l.href} href={l.href} className="px-4 py-2 rounded-xl border border-white/10 bg-white/5 text-sm font-medium text-white hover:bg-white/10">
              {l.label}
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
