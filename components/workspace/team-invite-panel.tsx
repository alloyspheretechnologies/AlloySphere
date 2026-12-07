"use client";

import { useState } from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { toast } from "@/components/shared/toast";
import { ShareButtons } from "@/components/share/share-buttons";
import { absoluteUrl } from "@/lib/share";

/**
 * Invite co-founders and teammates with a link (14 days, 10 uses), and share
 * the startup page with investors and advisors you already know.
 */
export function TeamInvitePanel({
  startupId,
  startupName,
  startupSlug,
  isOwner,
}: {
  startupId: string;
  startupName: string;
  startupSlug: string;
  isOwner: boolean;
}) {
  const [role, setRole] = useState<"member" | "admin">("member");
  const [link, setLink] = useState<string | null>(null);
  const [expires, setExpires] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const create = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const { data, error } = await getSupabaseBrowserClient().rpc("create_startup_invite", {
        p_startup_id: startupId,
        p_role: role,
      });
      const row = Array.isArray(data) ? data[0] : data;
      if (error || !row?.token) {
        toast.error("Could not create an invite link.");
        return;
      }
      setLink(absoluteUrl(`/join/${row.token}`));
      setExpires(new Date(row.expires_at).toLocaleDateString("en-IN", { day: "numeric", month: "short" }));
    } finally {
      setBusy(false);
    }
  };

  const revoke = async () => {
    if (!confirm("Turn off every active invite link for this startup?")) return;
    const { error } = await getSupabaseBrowserClient().rpc("revoke_startup_invites", { p_startup_id: startupId });
    if (error) {
      toast.error("Could not turn off the links.");
      return;
    }
    setLink(null);
    toast.success("Invite links turned off.");
  };

  return (
    <div className="grid gap-4 md:grid-cols-2 mt-6">
      <section className="glass-panel rounded-2xl border border-white/10 p-5 space-y-3">
        <h2 className="text-base font-bold text-white">Invite co-founders and teammates</h2>
        <p className="text-sm text-on-surface-variant">
          Investors look at team size first. Send this link to the people already building {startupName} with you.
        </p>
        <div className="flex flex-wrap gap-2 items-center">
          <select
            value={role}
            onChange={(e) => {
              setRole(e.target.value as "member" | "admin");
              setLink(null);
            }}
            aria-label="Role for people who join"
            className="bg-surface-container-high border border-white/10 rounded-lg px-3 py-2 text-sm text-white"
          >
            <option value="member">Join as member</option>
            {isOwner && <option value="admin">Join as admin (co-founder)</option>}
          </select>
          <button
            type="button"
            onClick={create}
            disabled={busy}
            className="px-4 py-2 bg-primary text-on-primary rounded-lg text-sm font-semibold disabled:opacity-50"
          >
            {busy ? "Creating…" : "Get invite link"}
          </button>
        </div>
        {link && (
          <div className="space-y-2">
            <input
              readOnly
              value={link}
              onFocus={(e) => e.currentTarget.select()}
              aria-label="Invite link"
              className="w-full bg-surface-container-high border border-white/10 rounded-lg px-3 py-2 text-xs text-white"
            />
            <p className="text-xs text-on-surface-variant">Works for 10 people until {expires}. Anyone with the link can join, so share it privately.</p>
            <ShareButtons
              url={link}
              text={`Join ${startupName} on AlloySphere`}
              subject={`Join ${startupName} on AlloySphere`}
              label="Send"
            />
            <button type="button" onClick={revoke} className="text-xs text-red-300 underline">
              Turn off invite links
            </button>
          </div>
        )}
      </section>

      <section className="glass-panel rounded-2xl border border-white/10 p-5 space-y-3">
        <h2 className="text-base font-bold text-white">Bring your investors and advisors</h2>
        <p className="text-sm text-on-surface-variant">
          Share your startup page with angels, mentors and friends who can vouch for you. They can follow you and request your data room.
        </p>
        <ShareButtons
          url={absoluteUrl(`/startup/${startupSlug}`)}
          text={`We're building ${startupName}. Here's our profile with our progress and open roles:`}
          subject={`${startupName} on AlloySphere`}
          label="Share"
        />
      </section>
    </div>
  );
}
