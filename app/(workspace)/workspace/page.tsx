"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { profileService } from "@/lib/services/profile.service";
import { startupService } from "@/lib/services/startup.service";
import { workflowService } from "@/lib/services/workflow.service";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { OptimizedImage } from "@/components/shared/optimized-image";
import { NoWorkspace } from "@/components/workspace/no-workspace";

interface Pipeline {
  openRoles: number;
  newApplications: number;
  inInterview: number;
  pendingPitches: number;
}

export default function WorkspacePage() {
  const [startup, setStartup] = useState<any>(null);
  const [members, setMembers] = useState<any[]>([]);
  const [canManage, setCanManage] = useState(false);
  const [myProfileId, setMyProfileId] = useState<string | null>(null);
  const [pipeline, setPipeline] = useState<Pipeline | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadWorkspace = async () => {
      try {
        const { data: profile } = await profileService.getCurrentProfile();
        if (!profile) return;
        setMyProfileId(profile.id);

        const { startup: myStartup, memberRole } = await workflowService.getWorkspaceContext(profile.id);
        if (!myStartup) return;
        const manager = memberRole === "owner" || memberRole === "admin";
        setStartup(myStartup);
        setCanManage(manager);

        const { data: mems } = await startupService.getMembers(myStartup.id);
        setMembers(mems || []);

        if (manager) {
          const supabase = getSupabaseBrowserClient();
          const count = async (q: PromiseLike<{ count: number | null }>) => (await q).count ?? 0;
          const [openRoles, newApplications, inInterview, pendingPitches] = await Promise.all([
            count(supabase.from("opportunities").select("id", { count: "exact", head: true }).eq("startup_id", myStartup.id).eq("status", "open")),
            count(supabase.from("applications").select("id", { count: "exact", head: true }).eq("startup_id", myStartup.id).in("status", ["applied", "reviewing"])),
            count(supabase.from("applications").select("id", { count: "exact", head: true }).eq("startup_id", myStartup.id).eq("status", "interview")),
            count(supabase.from("pitch_requests").select("id", { count: "exact", head: true }).eq("startup_id", myStartup.id).eq("status", "pending")),
          ]);
          setPipeline({ openRoles, newApplications, inInterview, pendingPitches });
        }
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    };
    loadWorkspace();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-8 h-8 border-2 border-white/20 border-t-white rounded-full animate-spin" />
      </div>
    );
  }

  if (!startup) return <NoWorkspace />;

  const stats = pipeline
    ? [
        { label: "Open roles", value: pipeline.openRoles, href: "/workspace/recruitment" },
        { label: "Applications to review", value: pipeline.newApplications, href: "/workspace/recruitment" },
        { label: "In interview", value: pipeline.inInterview, href: "/workspace/recruitment" },
        { label: "Pitch requests waiting", value: pipeline.pendingPitches, href: "/pitch-requests" },
      ]
    : [];

  return (
    <div className="flex-1 flex flex-col gap-8 w-full max-w-[1600px] mx-auto pb-12 animate-in fade-in">
      <header className="flex flex-col md:flex-row justify-between md:items-end gap-6">
        <div>
          <h1 className="text-3xl font-bold text-on-surface mb-2 flex flex-wrap items-center gap-3">
            {startup.name} Workspace
            {startup.stage && (
              <span className="bg-white/5 text-on-surface-variant px-2 py-1 rounded text-xs font-semibold capitalize border border-white/10">
                {startup.stage.replace("_", " ")}
              </span>
            )}
          </h1>
          <p className="text-on-surface-variant">
            {members.length} team member{members.length !== 1 ? "s" : ""}
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link href={`/startup/${startup.slug}`} className="glass-panel px-4 py-2 rounded-lg flex items-center gap-2 text-sm text-on-surface hover:bg-white/5 transition-colors border border-white/10">
            <span aria-hidden="true" className="material-symbols-outlined text-[18px]">visibility</span> Public profile
          </Link>
          {canManage && (
            <Link href="/workspace/recruitment" className="px-4 py-2 rounded-lg flex items-center gap-2 text-sm bg-primary text-on-primary font-semibold hover:bg-primary/90 transition-colors">
              <span aria-hidden="true" className="material-symbols-outlined text-[18px]">person_add</span> Post a role
            </Link>
          )}
        </div>
      </header>

      {stats.length > 0 && (
        <section aria-label="Pipeline" className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {stats.map((s) => (
            <Link key={s.label} href={s.href} className="glass-panel p-4 rounded-2xl border border-white/10 hover:border-white/20 transition-colors">
              <div className="text-xs text-on-surface-variant uppercase tracking-wider mb-1">{s.label}</div>
              <div className="text-2xl font-bold text-white">{s.value}</div>
            </Link>
          ))}
        </section>
      )}

      <div className="grid grid-cols-1 gap-6">
        <div className="glass-panel rounded-2xl p-6 border border-white/10 max-w-2xl">
          <h3 className="text-base font-bold text-on-surface mb-4 flex items-center gap-2">
            <span aria-hidden="true" className="material-symbols-outlined text-on-surface-variant">group</span> Team Members
          </h3>
          <div className="space-y-3">
            {members.map((m: any, i: number) => (
              <div key={m.id || i} className="flex items-center gap-3">
                {m.profile?.avatar_url ? (
                  <OptimizedImage src={m.profile.avatar_url} alt={`${m.profile?.name || "Member"} avatar`} width={40} height={40} className="w-10 h-10 rounded-lg object-cover border border-white/10" />
                ) : (
                  <div className="w-10 h-10 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-sm font-bold text-white">
                    {(m.profile?.name || "U").substring(0, 2).toUpperCase()}
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <div className="text-base font-medium text-white truncate">{m.profile?.name || "Member"}</div>
                  <div className="text-sm text-on-surface-variant capitalize">{m.role}</div>
                </div>
                {m.user_id !== myProfileId && (
                  <Link href={`/messages?to=${m.user_id}`} aria-label={`Message ${m.profile?.name || "member"}`} className="p-2 rounded-lg text-on-surface-variant hover:text-white hover:bg-white/5">
                    <span aria-hidden="true" className="material-symbols-outlined text-[18px]">chat</span>
                  </Link>
                )}
              </div>
            ))}
          </div>
          <Link href="/workspace/team" className="mt-6 w-full py-2 border border-white/10 rounded-lg text-sm text-white hover:bg-white/5 transition-colors text-center block font-semibold">
            {canManage ? "Manage Team" : "View Team"}
          </Link>
        </div>
      </div>
    </div>
  );
}
