"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { savePendingInvite } from "@/lib/trust/pending-invite";

type Preview = { startup_name: string; startup_slug: string; role: string; valid: boolean };

export function JoinStartupClient({ token }: { token: string }) {
  const router = useRouter();
  const [preview, setPreview] = useState<Preview | null | undefined>(undefined);
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    (async () => {
      const [{ data }, { data: auth }] = await Promise.all([
        supabase.rpc("preview_startup_invite", { p_token: token }),
        supabase.auth.getUser(),
      ]);
      const row = (Array.isArray(data) ? data[0] : data) as Preview | undefined;
      setPreview(row ?? null);
      setSignedIn(!!auth.user);
      if (!auth.user && row?.valid) savePendingInvite(token);
    })().catch(() => setPreview(null));
  }, [token]);

  const join = async () => {
    if (joining) return;
    setJoining(true);
    setError(null);
    const { data, error: err } = await getSupabaseBrowserClient().rpc("accept_startup_invite", { p_token: token });
    if (err) {
      setError(err.message.includes("expired") ? "This invite link has expired. Ask for a new one." : "Could not join. Finish setting up your profile first, then open the link again.");
      setJoining(false);
      return;
    }
    router.push(`/workspace/team?joined=${encodeURIComponent(String(data || ""))}`);
  };

  const card = "max-w-md mx-auto glass-panel rounded-2xl border border-white/10 p-8 text-center space-y-4";

  if (preview === undefined || signedIn === null) {
    return <div className={card}><p className="text-sm text-on-surface-variant">Checking your invite…</p></div>;
  }

  if (!preview || !preview.valid) {
    return (
      <div className={card}>
        <h1 className="text-xl font-bold text-white">This invite link doesn&apos;t work</h1>
        <p className="text-sm text-on-surface-variant">It may have expired or been turned off. Ask the founder for a new link.</p>
        <Link href="/discover" className="underline text-sm">Browse startups</Link>
      </div>
    );
  }

  return (
    <div className={card}>
      <p className="text-xs uppercase tracking-wider text-on-surface-variant">You&apos;re invited</p>
      <h1 className="text-2xl font-bold text-white">Join {preview.startup_name}</h1>
      <p className="text-sm text-on-surface-variant">
        You&apos;ll join the team as {preview.role === "admin" ? "an admin" : "a member"} and show up on its public team page.
      </p>
      {signedIn ? (
        <button
          type="button"
          onClick={join}
          disabled={joining}
          className="w-full px-4 py-2.5 bg-primary text-on-primary rounded-xl text-sm font-semibold disabled:opacity-50"
        >
          {joining ? "Joining…" : `Join ${preview.startup_name}`}
        </button>
      ) : (
        <div className="space-y-2">
          <Link href="/role-selection" className="block w-full px-4 py-2.5 bg-primary text-on-primary rounded-xl text-sm font-semibold">
            Create a free account to join
          </Link>
          <Link href="/login" className="block text-sm underline text-on-surface-variant">I already have an account</Link>
          <p className="text-xs text-on-surface-variant">We&apos;ll bring you back to this invite after you sign in.</p>
        </div>
      )}
      {error && <p className="text-sm text-red-300">{error}</p>}
      <Link href={`/startup/${preview.startup_slug}`} className="block text-xs underline text-on-surface-variant">
        See {preview.startup_name}&apos;s profile first
      </Link>
    </div>
  );
}
