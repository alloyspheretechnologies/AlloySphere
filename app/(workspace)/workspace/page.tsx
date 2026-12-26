"use client";

import { Icon } from "@/components/ui/icon";
import { AppHeader } from "@/components/layout/app-header";
import { useEffect, useState } from "react";
import Link from "next/link";
import { profileService } from "@/lib/services/profile.service";
import { startupService } from "@/lib/services/startup.service";
import { taskService, type TeamTask } from "@/lib/services/task.service";
import { workspaceService } from "@/lib/services/workspace.service";
import { dueLabel, isOverdue, TASK_STATUS_LABEL } from "@/lib/tasks";
import { workflowService } from "@/lib/services/workflow.service";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { OptimizedImage } from "@/components/shared/optimized-image";
import { Ledger, LedgerEmpty, LedgerRow, Standing } from "@/components/home/ledger";
import { NoWorkspace } from "@/components/workspace/no-workspace";
import { useLiveRefresh } from "@/hooks/use-live-refresh";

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
  const [myTasks, setMyTasks] = useState<TeamTask[]>([]);
  const [loading, setLoading] = useState(true);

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

      const { data: workspace } = await workspaceService.getWorkspaceByStartup(myStartup.id);
      if (workspace) setMyTasks((await taskService.listMineOpen(workspace.id, profile.id)).data);

      if (manager) {
        const supabase = getSupabaseBrowserClient();
        const count = async (q: PromiseLike<{ count: number | null }>) => (await q).count ?? 0;
        const [openRoles, newApplications, inInterview, pendingPitches] = await Promise.all([
          count(supabase.from("opportunities").select("id", { count: "exact", head: true }).eq("startup_id", myStartup.id).eq("status", "open")),
          count(supabase.from("applications").select("id", { count: "exact", head: true }).eq("startup_id", myStartup.id).in("status", ["applied", "reviewing"])),
          count(supabase.from("applications").select("id", { count: "exact", head: true }).eq("startup_id", myStartup.id).eq("status", "interview")),
          count(supabase.from("pitch_requests").select("id", { count: "exact", head: true }).eq("startup_id", myStartup.id).eq("initiated_by", "investor").eq("status", "pending")),
        ]);
        setPipeline({ openRoles, newApplications, inInterview, pendingPitches });
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadWorkspace();
  }, []);
  useLiveRefresh(loadWorkspace);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-8 h-8 border-2 border-white/20 border-t-white rounded-full animate-spin" />
      </div>
    );
  }

  if (!startup) return <NoWorkspace />;

  return (
    <div className="flex-1 flex flex-col gap-8 w-full pb-12 animate-in fade-in">
      <AppHeader
        title={startup.name}
        lead={[
          startup.stage ? `${startup.stage === "mvp" ? "MVP" : startup.stage.replace("_", " ").replace(/^./, (c: string) => c.toUpperCase())} stage` : null,
          members.length > 0 ? `${members.length} team member${members.length === 1 ? "" : "s"}` : null,
        ]
          .filter(Boolean)
          .join(", ")}
        art="workspace"
        className=""
      >
        <div className="flex flex-wrap gap-3">
          <Link href={`/startup/${startup.slug}`} className="px-4 py-2 rounded-lg flex items-center gap-2 text-sm font-semibold text-on-surface border border-white/25 hover:border-white">
            <Icon name="visibility" className="text-[18px]" /> Public page
          </Link>
          {canManage && (
            <Link href="/workspace/recruitment" className="px-4 py-2 rounded-lg flex items-center gap-2 text-sm bg-primary text-on-primary font-semibold hover:bg-primary/90 transition-colors">
              <Icon name="person_add" className="text-[18px]" /> Post a role
            </Link>
          )}
        </div>
      </AppHeader>

      {pipeline && (
        <Standing
          facts={[
            { count: pipeline.openRoles, one: "open role", many: "open roles", href: "/workspace/recruitment" },
            { count: pipeline.newApplications, one: "application to review", many: "applications to review", href: "/workspace/recruitment" },
            { count: pipeline.inInterview, one: "person in interview", many: "people in interview", href: "/workspace/recruitment" },
            { count: pipeline.pendingPitches, one: "pitch request waiting", many: "pitch requests waiting", href: "/pitch-requests" },
          ]}
        />
      )}

      <div className="max-w-3xl">
        <Ledger title="Your tasks" action={{ label: "All tasks", href: "/workspace/tasks" }}>
          {myTasks.length > 0 ? (
            <ul>
              {myTasks.map((t) => (
                <LedgerRow
                  key={t.id}
                  href="/workspace/tasks"
                  title={t.title}
                  detail={TASK_STATUS_LABEL[t.status]}
                  side={t.due_date ? (isOverdue(t) ? <span className="rounded bg-sunshine px-2 py-0.5 font-semibold text-graphite">Overdue</span> : `Due ${dueLabel(t.due_date)}`) : undefined}
                />
              ))}
            </ul>
          ) : (
            <LedgerEmpty>Nothing is assigned to you. <Link href="/workspace/tasks">See or add team tasks</Link>.</LedgerEmpty>
          )}
        </Ledger>
      </div>

      <div className="max-w-3xl">
        <Ledger title="Team" action={{ label: canManage ? "Manage team" : "View team", href: "/workspace/team" }}>
          <ul>
            {members.map((m: any, i: number) => (
              <li key={m.id || i} className="flex items-center gap-3 border-b border-white/15 py-3.5">
                {m.profile?.avatar_url ? (
                  <OptimizedImage src={m.profile.avatar_url} alt={`${m.profile?.name || "Member"} avatar`} width={40} height={40} className="w-10 h-10 rounded-full object-cover border border-white/10" />
                ) : (
                  <div className="w-10 h-10 rounded-full bg-graphite flex items-center justify-center text-sm font-bold text-cloud">
                    {(m.profile?.name || "U").substring(0, 2).toUpperCase()}
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <div className="text-base font-medium text-white truncate">{m.profile?.name || "Member"}</div>
                  <div className="text-sm text-on-surface-variant first-letter:uppercase">{m.role}</div>
                </div>
                {m.user_id !== myProfileId && (
                  <Link href={`/messages?to=${m.user_id}`} aria-label={`Message ${m.profile?.name || "member"}`} className="p-2 rounded-lg text-on-surface-variant hover:text-white hover:bg-white/5">
                    <Icon name="chat" className="text-[18px]" />
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </Ledger>
      </div>
    </div>
  );
}
