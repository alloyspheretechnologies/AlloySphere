"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AppHeader } from "@/components/layout/app-header";
import { Icon } from "@/components/ui/icon";
import { Modal } from "@/components/shared/modal";
import { toast } from "@/components/shared/toast";
import { NoWorkspace } from "@/components/workspace/no-workspace";
import { useLiveRefresh } from "@/hooks/use-live-refresh";
import { useRealtimeSubscription } from "@/hooks/use-realtime-subscription";
import { postService } from "@/lib/services/post.service";
import { profileService } from "@/lib/services/profile.service";
import { startupService } from "@/lib/services/startup.service";
import { taskService, type TeamTask } from "@/lib/services/task.service";
import { workflowService } from "@/lib/services/workflow.service";
import { workspaceService } from "@/lib/services/workspace.service";
import { refreshPublicPage } from "@/lib/startup/public-update";
import { byDue, dueLabel, isOverdue, TASK_GROUPS, TASK_STATUS_LABEL, TASK_TITLE_MAX } from "@/lib/tasks";
import type { Startup, TaskStatus } from "@/lib/types";

interface Member {
  id: string;
  name: string;
}

interface Team {
  startup: Startup;
  workspaceId: string;
  myId: string;
  canManage: boolean;
  members: Member[];
}

const FIELD = "rounded-lg border border-white/20 bg-surface-container-high px-3 py-2.5 text-base text-white focus:border-white focus:outline-none";

export default function TasksPage() {
  const [team, setTeam] = useState<Team | null>(null);
  const [tasks, setTasks] = useState<TeamTask[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "none" | "failed">("loading");

  const [title, setTitle] = useState("");
  const [assignee, setAssignee] = useState("");
  const [due, setDue] = useState("");
  const [adding, setAdding] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [sharing, setSharing] = useState<TeamTask | null>(null);
  const [milestone, setMilestone] = useState("");
  const [publishing, setPublishing] = useState(false);

  const load = useCallback(async () => {
    try {
      const { data: profile, error: profileError } = await profileService.getCurrentProfile();
      if (!profile) throw profileError ?? new Error("No profile");
      const { startup, memberRole } = await workflowService.getWorkspaceContext(profile.id);
      if (!startup) {
        setState("none");
        return;
      }
      const [{ data: workspace, error: workspaceError }, { data: rows, error: membersError }] = await Promise.all([
        workspaceService.getWorkspaceByStartup(startup.id),
        startupService.getMembers(startup.id),
      ]);
      if (!workspace || membersError) throw workspaceError ?? membersError ?? new Error("No workspace");
      const { data, error } = await taskService.list(workspace.id);
      if (error) throw error;
      setTeam({
        startup,
        workspaceId: workspace.id,
        myId: profile.id,
        canManage: memberRole === "owner" || memberRole === "admin",
        members: ((rows ?? []) as { user_id: string; status?: string; profile?: { name?: string } | null }[])
          .filter((m) => !m.status || m.status === "active")
          .map((m) => ({ id: m.user_id, name: m.profile?.name || "Member" })),
      });
      setTasks(data);
      setState("ready");
    } catch (e) {
      console.error(e);
      // A failed background refresh keeps the list that is already on screen.
      setState((s) => (s === "ready" ? s : "failed"));
    }
  }, []);

  useEffect(() => {
    // Data comes from the network; state is set after the awaits.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);
  useLiveRefresh(load);
  useRealtimeSubscription({
    table: "tasks",
    filter: team ? `workspace_id=eq.${team.workspaceId}` : undefined,
    enabled: !!team,
    onData: () => void load(),
  });

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!team || !title.trim() || adding) return;
    setAdding(true);
    const { error } = await taskService.create({
      workspaceId: team.workspaceId,
      reporterId: team.myId,
      title,
      assigneeId: assignee || null,
      dueDay: due,
    });
    setAdding(false);
    if (error) {
      console.error(error);
      toast.error("Couldn't add the task. Please try again.");
      return;
    }
    toast.success(assignee && assignee !== team.myId ? `Task added. ${nameOf(assignee)} has been told.` : "Task added.");
    setTitle("");
    setAssignee("");
    setDue("");
    await load();
  };

  const change = async (task: TeamTask, run: () => Promise<{ error: unknown }>, failure: string) => {
    setBusyId(task.id);
    const { error } = await run();
    if (error) {
      console.error(error);
      toast.error(failure);
    }
    await load();
    setBusyId(null);
    return !error;
  };

  const remove = (task: TeamTask) => {
    if (!confirm(`Delete "${task.title}"?`)) return;
    void change(task, () => taskService.remove(task.id), "Couldn't delete the task. Please try again.");
  };

  const publish = async () => {
    if (!team || !milestone.trim() || publishing) return;
    setPublishing(true);
    const { error } = await postService.publishToPublicPage({
      startup_id: team.startup.id,
      author_id: team.myId,
      content: milestone,
      type: "milestone",
    });
    if (error) {
      console.error(error);
      toast.error("Couldn't publish the milestone. Please try again.");
    } else {
      await refreshPublicPage(team.startup.slug);
      toast.success("Milestone published on your public page.");
      setSharing(null);
    }
    setPublishing(false);
  };

  const nameOf = (id: string | null) =>
    !id ? "Nobody yet" : id === team?.myId ? "You" : team?.members.find((m) => m.id === id)?.name ?? "Former member";

  if (state === "loading") {
    return (
      <div className="flex items-center justify-center py-20" role="status" aria-label="Loading tasks">
        <div className="w-8 h-8 border-2 border-white/20 border-t-white rounded-full animate-spin" />
      </div>
    );
  }
  if (state === "none") return <NoWorkspace />;
  if (state === "failed" || !team) {
    return (
      <div className="py-16 text-center">
        <h1 className="text-2xl font-bold">Tasks didn&apos;t load</h1>
        <p className="mt-2 text-on-surface-variant">Check your connection, then try again.</p>
        <button type="button" onClick={() => { setState("loading"); void load(); }} className="mt-6 rounded-lg bg-primary px-6 py-2.5 text-sm font-semibold text-on-primary">
          Try again
        </button>
      </div>
    );
  }

  return (
    <div className="w-full animate-in fade-in space-y-10 pb-12">
      <AppHeader title="Tasks" lead={`What the ${team.startup.name} team is working on.`} art="work" className="" />

      <form onSubmit={add} className="grid max-w-4xl gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_12rem_11rem_auto] lg:items-end">
        <label className="flex flex-col gap-1.5 text-sm font-medium sm:col-span-2 lg:col-span-1">
          New task
          <input type="text" required maxLength={TASK_TITLE_MAX} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Test the prototype with 5 people" className={FIELD} />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Who does it
          <select value={assignee} onChange={(e) => setAssignee(e.target.value)} className={FIELD}>
            <option value="">Nobody yet</option>
            {team.members.map((m) => <option key={m.id} value={m.id}>{nameOf(m.id)}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Due date
          <input type="date" value={due} onChange={(e) => setDue(e.target.value)} className={FIELD} />
        </label>
        <button type="submit" disabled={adding || !title.trim()} className="min-h-12 rounded-lg bg-primary px-6 text-base font-semibold text-on-primary hover:bg-primary/90 disabled:opacity-50 sm:col-span-2 lg:col-span-1">
          {adding ? "Adding..." : "Add task"}
        </button>
      </form>

      {tasks.length === 0 && (
        <p className="max-w-[34rem] text-lg leading-relaxed text-on-surface-variant">
          No tasks yet. Add the next thing your team has to do. The person you pick gets a notification.
          {team.canManage && team.members.length < 2 && (
            <> Working alone for now? <Link href="/workspace/recruitment" className="text-white underline underline-offset-4">Post a role</Link> to find a teammate.</>
          )}
        </p>
      )}

      {tasks.length > 0 && TASK_GROUPS.map((g) => {
        const rows = tasks.filter((t) => g.statuses.includes(t.status));
        const sorted = g.status === "done"
          ? [...rows].sort((a, b) => ((a.completed_at ?? a.created_at) < (b.completed_at ?? b.created_at) ? 1 : -1))
          : [...rows].sort(byDue);
        return (
          <section key={g.status} aria-labelledby={`tasks-${g.status}`} className="max-w-4xl">
            <h2 id={`tasks-${g.status}`} className="border-b-2 border-white pb-3 text-xl font-bold">
              {TASK_STATUS_LABEL[g.status]} ({rows.length})
            </h2>
            {rows.length === 0 && <p className="py-4 text-on-surface-variant">Nothing here.</p>}
            <ul>
              {sorted.map((task) => {
                const overdue = isOverdue(task);
                return (
                  <li key={task.id} className="flex flex-col gap-3 border-b border-white/15 py-4 md:flex-row md:items-center md:justify-between md:gap-6">
                    <div className="min-w-0">
                      <p className="break-words text-[17px] font-semibold">{task.title}</p>
                      <p className="mt-0.5 text-[15px] text-on-surface-variant">
                        {nameOf(task.assignee_id)}
                        {task.status === "done" && task.completed_at
                          ? `, finished ${new Date(task.completed_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}`
                          : task.due_date && <>, due {dueLabel(task.due_date)}</>}
                        {overdue && <span className="ml-2 rounded bg-sunshine px-2 py-0.5 text-sm font-semibold text-graphite">Overdue</span>}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      {task.status === "done" && team.canManage && (
                        <button type="button" onClick={() => { setSharing(task); setMilestone(task.title); }} className="min-h-11 rounded-lg border border-white/30 px-4 text-sm font-semibold hover:border-white">
                          Share as milestone
                        </button>
                      )}
                      {g.status !== "done" && (
                        <select aria-label={`Who does "${task.title}"`} value={task.assignee_id ?? ""} disabled={busyId === task.id}
                          onChange={(e) => void change(task, () => taskService.assign(task.id, e.target.value || null), "Couldn't change who does this task.")}
                          className={`${FIELD} max-w-40 !py-2 text-sm`}>
                          <option value="">Nobody yet</option>
                          {task.assignee_id && !team.members.some((m) => m.id === task.assignee_id) && <option value={task.assignee_id}>Former member</option>}
                          {team.members.map((m) => <option key={m.id} value={m.id}>{nameOf(m.id)}</option>)}
                        </select>
                      )}
                      <select aria-label={`Status of "${task.title}"`} value={task.status} disabled={busyId === task.id}
                        onChange={(e) => void change(task, () => taskService.setStatus(task.id, e.target.value as TaskStatus), "Couldn't change the status.")}
                        className={`${FIELD} !py-2 text-sm`}>
                        {(["todo", "in_progress", "done"] as TaskStatus[]).concat(["todo", "in_progress", "done"].includes(task.status) ? [] : [task.status]).map((s) => (
                          <option key={s} value={s}>{TASK_STATUS_LABEL[s]}</option>
                        ))}
                      </select>
                      <button type="button" aria-label={`Delete "${task.title}"`} disabled={busyId === task.id} onClick={() => remove(task)} className="flex h-11 w-11 items-center justify-center rounded-lg text-on-surface-variant hover:bg-white/5 hover:text-red-400">
                        <Icon name="delete" className="text-[20px]" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}

      <Modal open={!!sharing} onClose={() => setSharing(null)} title="Share as a milestone" description={`Anyone with the link to ${team.startup.name}'s public page can read this.`}>
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Milestone
          <textarea rows={4} maxLength={2000} value={milestone} onChange={(e) => setMilestone(e.target.value)} className={`${FIELD} resize-none`} />
        </label>
        <div className="mt-5 flex justify-end gap-3">
          <button type="button" onClick={() => setSharing(null)} className="min-h-11 px-4 text-sm font-semibold text-on-surface-variant hover:text-white">Cancel</button>
          <button type="button" disabled={publishing || !milestone.trim()} onClick={() => void publish()} className="min-h-11 rounded-lg bg-primary px-5 text-sm font-semibold text-on-primary disabled:opacity-50">
            {publishing ? "Publishing..." : "Publish milestone"}
          </button>
        </div>
      </Modal>
    </div>
  );
}
