"use client";

import { useEffect, useState } from "react";
import { profileService } from "@/lib/services/profile.service";
import { startupService } from "@/lib/services/startup.service";
import { workflowService } from "@/lib/services/workflow.service";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { OptimizedImage } from "@/components/shared/optimized-image";
import { toast } from "@/components/shared/toast";
import { NoWorkspace } from "@/components/workspace/no-workspace";
import { TeamInvitePanel } from "@/components/workspace/team-invite-panel";

export default function TeamPage() {
  const [members, setMembers] = useState<any[]>([]);
  const [startup, setStartup] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [canManage, setCanManage] = useState(false);
  const [myProfileId, setMyProfileId] = useState<string | null>(null);
  const [isOwner, setIsOwner] = useState(false);
  const router = useRouter();

  const loadData = async () => {
    try {
      const { data: profile } = await profileService.getCurrentProfile();
      if (!profile) return;
      const { startup: myStartup, memberRole } = await workflowService.getWorkspaceContext(profile.id);
      setCanManage(memberRole === "owner" || memberRole === "admin");
      setIsOwner(memberRole === "owner");
      setMyProfileId(profile.id);
      if (!myStartup) { setLoading(false); return; }
      setStartup(myStartup);
      const { data: mems } = await startupService.getMembers(myStartup.id);
      setMembers(mems || []);
    } catch (e) {
      console.error(e);
      toast.error("Unable to load team members.");
    } finally { setLoading(false); }
  };

  useEffect(() => { loadData(); }, []);

  const handleRemoveMember = async (userId: string) => {
    const leaving = userId === myProfileId;
    if (!startup || !confirm(leaving ? `Leave ${startup.name}?` : "Remove this team member?")) return;
    const { error } = await startupService.removeMember(startup.id, userId);
    if (error) {
      toast.error(leaving ? "Could not leave the team." : "Failed to remove team member.");
      return;
    }
    if (leaving) {
      toast.success(`You left ${startup.name}.`);
      router.push("/home");
      return;
    }
    toast.success("Team member removed.");
    await loadData();
  };

  if (loading) return <div className="flex items-center justify-center py-20"><div className="w-8 h-8 border-2 border-white/20 border-t-white rounded-full animate-spin" /></div>;

  if (!startup) return <NoWorkspace />;

  const roleOrder: Record<string, number> = { owner: 0, admin: 1, member: 2, viewer: 3 };
  const sorted = [...members].sort((a, b) => (roleOrder[a.role] ?? 9) - (roleOrder[b.role] ?? 9));

  return (
    <div className="w-full max-w-[1200px] mx-auto animate-in fade-in">
      <header className="mb-6 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-on-surface">Team</h1>
          <p className="text-sm text-on-surface-variant mt-1">{members.length} member{members.length !== 1 ? "s" : ""} in {startup?.name || "your startup"}</p>
        </div>
        {canManage && (
          <Link href="/workspace/recruitment"
            className="px-5 py-2.5 bg-primary text-on-primary rounded-xl font-semibold text-sm hover:bg-primary/90 transition-all flex items-center justify-center gap-2 shrink-0">
            <span aria-hidden="true" className="material-symbols-outlined text-[18px]">person_add</span> Add people via Hiring
          </Link>
        )}
      </header>

      <div className="glass-panel rounded-2xl border border-white/10 overflow-x-auto">
        <div className="min-w-[520px]">
          <div className="grid grid-cols-[1fr_auto_auto_auto] gap-4 px-4 sm:px-6 py-3 border-b border-white/5 text-xs text-on-surface-variant uppercase tracking-wider font-semibold">
            <span>Member</span>
            <span>Role</span>
            <span>Status</span>
            <span></span>
          </div>
          {sorted.map((m: any) => (
            <div key={m.id} className="grid grid-cols-[1fr_auto_auto_auto] gap-4 px-4 sm:px-6 py-4 border-b border-white/5 last:border-0 items-center hover:bg-white/[0.02] transition-colors">
              <div className="flex items-center gap-3 min-w-0">
                {m.profile?.avatar_url ? (
                  <OptimizedImage src={m.profile.avatar_url} alt={`${m.profile?.name || "Member"} avatar`} width={40} height={40} className="w-10 h-10 rounded-lg object-cover border border-white/10 shrink-0" />
                ) : (
                  <div className="w-10 h-10 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-sm font-bold text-white shrink-0">
                    {(m.profile?.name || "U").substring(0, 2).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="text-sm font-medium text-white truncate">{m.profile?.name || "Member"}</div>
                  <div className="text-xs text-on-surface-variant truncate">{m.profile?.headline || m.profile?.role || ""}</div>
                </div>
              </div>
              <span className={`text-xs font-bold uppercase px-2 py-1 rounded capitalize ${
                m.role === "owner" ? "bg-white/10 text-white" :
                m.role === "admin" ? "bg-amber-500/20 text-amber-400" :
                "bg-white/5 text-on-surface-variant"
              }`}>{m.role}</span>
              <span className="flex items-center gap-1.5">
                <div className={`w-2 h-2 rounded-full ${m.status === "active" ? "bg-emerald-400" : "bg-white/30"}`} />
                <span className="text-xs text-on-surface-variant capitalize">{m.status}</span>
              </span>
              <div className="flex items-center gap-1">
                {m.user_id !== myProfileId && (
                  <Link href={`/messages?to=${m.user_id}`}
                    aria-label={`Message ${m.profile?.name || "member"}`}
                    className="text-on-surface-variant hover:text-white transition-colors p-1 rounded hover:bg-white/5">
                    <span aria-hidden="true" className="material-symbols-outlined text-[18px]">chat</span>
                  </Link>
                )}
                {m.role !== "owner" && (canManage || m.user_id === myProfileId) && (
                  <button type="button" onClick={() => handleRemoveMember(m.user_id)}
                    aria-label={m.user_id === myProfileId ? "Leave team" : `Remove ${m.profile?.name || "member"}`}
                    title={m.user_id === myProfileId ? "Leave team" : "Remove from team"}
                    className="text-on-surface-variant hover:text-red-400 transition-colors p-1 rounded hover:bg-white/5">
                    <span aria-hidden="true" className="material-symbols-outlined text-[18px]">{m.user_id === myProfileId ? "logout" : "close"}</span>
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {canManage && (
        <TeamInvitePanel startupId={startup.id} startupName={startup.name} startupSlug={startup.slug} isOwner={isOwner} />
      )}
    </div>
  );
}
