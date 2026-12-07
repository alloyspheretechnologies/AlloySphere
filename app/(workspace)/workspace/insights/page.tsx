"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { profileService } from "@/lib/services/profile.service";
import { workflowService } from "@/lib/services/workflow.service";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { NoWorkspace } from "@/components/workspace/no-workspace";
import { OptimizedImage } from "@/components/shared/optimized-image";

interface Viewer {
  viewer_id: string;
  name: string | null;
  avatar_url: string | null;
  headline: string | null;
  role: string | null;
  firm_name: string | null;
  views: number;
  last_seen: string;
}

interface RoomViewer {
  access_id: string;
  investor_profile_id: string;
  investor_name: string | null;
  investor_headline: string | null;
  status: string;
  last_viewed_at: string | null;
  views: number;
}

const RANGES = [7, 30, 90];

function ago(iso: string | null) {
  if (!iso) return "Not opened yet";
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 60) return `${Math.max(mins, 1)} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} h ago`;
  return `${Math.round(hours / 24)} d ago`;
}

export default function WhoViewedPage() {
  const [loading, setLoading] = useState(true);
  const [startup, setStartup] = useState<any>(null);
  const [allowed, setAllowed] = useState(false);
  const [days, setDays] = useState(30);
  const [viewers, setViewers] = useState<Viewer[]>([]);
  const [room, setRoom] = useState<RoomViewer[]>([]);

  useEffect(() => {
    (async () => {
      const { data: prof } = await profileService.getCurrentProfile();
      if (!prof) return setLoading(false);
      const { startup: s, memberRole } = await workflowService.getWorkspaceContext(prof.id);
      setStartup(s);
      setAllowed(memberRole === "owner");
      setLoading(false);
    })().catch(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!startup || !allowed) return;
    const supabase = getSupabaseBrowserClient();
    Promise.all([
      supabase.rpc("list_startup_viewers", { p_startup_id: startup.id, p_days: days }),
      supabase.rpc("list_data_room_access", { p_startup_id: startup.id }),
    ]).then(([v, r]) => {
      setViewers((v.data as Viewer[]) ?? []);
      setRoom(((r.data as RoomViewer[]) ?? []).filter((x) => x.status === "active" || x.views > 0));
    });
  }, [startup, allowed, days]);

  if (loading) return <div className="flex items-center justify-center py-20"><div className="w-8 h-8 border-2 border-white/20 border-t-white rounded-full animate-spin" /></div>;
  if (!startup) return <NoWorkspace />;
  if (!allowed) {
    return (
      <div className="w-full max-w-[700px] mx-auto glass-panel p-8 rounded-2xl border border-white/10 text-center">
        <h1 className="text-xl font-bold text-white mb-2">Who viewed you</h1>
        <p className="text-sm text-on-surface-variant">Only the startup&apos;s owner can see who viewed it.</p>
      </div>
    );
  }

  const investors = viewers.filter((v) => v.role === "investor");
  const others = viewers.filter((v) => v.role !== "investor");

  const Row = ({ v }: { v: Viewer }) => (
    <li className="flex items-center gap-3 px-4 py-3">
      {v.avatar_url ? (
        <OptimizedImage src={v.avatar_url} alt="" width={36} height={36} className="w-9 h-9 rounded-lg object-cover border border-white/10" />
      ) : (
        <div className="w-9 h-9 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-xs font-bold text-white">
          {(v.name || "?").slice(0, 2).toUpperCase()}
        </div>
      )}
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-white truncate">
          {v.name || "Member"}
          {v.firm_name ? <span className="text-on-surface-variant font-normal"> · {v.firm_name}</span> : null}
        </p>
        <p className="text-xs text-on-surface-variant truncate">{v.headline || v.role}</p>
      </div>
      <div className="text-right text-xs text-on-surface-variant shrink-0">
        <p>{v.views} view{v.views === 1 ? "" : "s"}</p>
        <p>{ago(v.last_seen)}</p>
      </div>
      <Link href={`/messages?to=${v.viewer_id}`} aria-label={`Message ${v.name || "member"}`} className="p-1 text-on-surface-variant hover:text-white">
        <span aria-hidden="true" className="material-symbols-outlined text-[18px]">chat</span>
      </Link>
    </li>
  );

  return (
    <div className="w-full max-w-[900px] mx-auto animate-in fade-in pb-12 space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-on-surface">Who viewed {startup.name}</h1>
          <p className="text-sm text-on-surface-variant mt-1">Signed-in people who opened your startup page. Your own team isn&apos;t counted.</p>
        </div>
        <div className="flex gap-1" role="group" aria-label="Time range">
          {RANGES.map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDays(d)}
              aria-pressed={days === d}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${days === d ? "bg-white/10 border-white/30 text-white" : "border-white/10 text-on-surface-variant"}`}
            >
              {d} days
            </button>
          ))}
        </div>
      </header>

      <div className="grid grid-cols-3 gap-3">
        {[
          { label: "Investors", value: investors.length },
          { label: "Other visitors", value: others.length },
          { label: "Data room viewers", value: room.filter((r) => r.views > 0).length },
        ].map((m) => (
          <div key={m.label} className="glass-panel rounded-2xl border border-white/10 p-4">
            <p className="text-xs text-on-surface-variant">{m.label}</p>
            <p className="text-2xl font-bold text-white mt-1">{m.value}</p>
          </div>
        ))}
      </div>

      <section className="glass-panel rounded-2xl border border-white/10">
        <h2 className="px-4 pt-4 text-base font-bold text-white">Investors</h2>
        {investors.length === 0 ? (
          <p className="p-4 text-sm text-on-surface-variant">
            No investors yet in this period. A complete <Link href="/workspace/fundraising" className="underline">investor profile</Link> and the{" "}
            <Link href="/cohort" className="underline">Investor-Ready Cohort</Link> are the fastest ways to get seen.
          </p>
        ) : (
          <ul className="divide-y divide-white/5">{investors.map((v) => <Row key={v.viewer_id} v={v} />)}</ul>
        )}
      </section>

      <section className="glass-panel rounded-2xl border border-white/10">
        <h2 className="px-4 pt-4 text-base font-bold text-white">Data room</h2>
        {room.length === 0 ? (
          <p className="p-4 text-sm text-on-surface-variant">Nobody has access to your data room yet.</p>
        ) : (
          <ul className="divide-y divide-white/5">
            {room.map((r) => (
              <li key={r.access_id} className="flex items-center justify-between px-4 py-3 text-sm">
                <div className="min-w-0">
                  <p className="text-white truncate">{r.investor_name || "Investor"}</p>
                  <p className="text-xs text-on-surface-variant truncate">{r.investor_headline || ""}</p>
                </div>
                <div className="text-right text-xs text-on-surface-variant">
                  <p>{r.views} document view{r.views === 1 ? "" : "s"}</p>
                  <p>{ago(r.last_viewed_at)}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="glass-panel rounded-2xl border border-white/10">
        <h2 className="px-4 pt-4 text-base font-bold text-white">Founders and talent</h2>
        {others.length === 0 ? (
          <p className="p-4 text-sm text-on-surface-variant">No other visitors in this period.</p>
        ) : (
          <ul className="divide-y divide-white/5">{others.map((v) => <Row key={v.viewer_id} v={v} />)}</ul>
        )}
      </section>
    </div>
  );
}
