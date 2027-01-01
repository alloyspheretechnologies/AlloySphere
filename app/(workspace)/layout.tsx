"use client";

import { useEffect, useState } from "react";
import { profileService } from "@/lib/services/profile.service";
import { currentWorkspace, workflowService, type WorkspaceContext } from "@/lib/services/workflow.service";
import { useWorkspaceStore } from "@/lib/store/useWorkspaceStore";
import { AppShell } from "@/components/workspace/app-shell";
import { StartupSwitcher } from "@/components/workspace/startup-switcher";

export default function WorkspaceGroupLayout({ children }: { children: React.ReactNode }) {
  const { startup: current, setStartup } = useWorkspaceStore();
  const [workspaces, setWorkspaces] = useState<WorkspaceContext[]>([]);
  const [profile, setProfile] = useState<any>(null);
  const [manages, setManages] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const { data: me } = await profileService.getCurrentProfile();
        if (!me) return;
        setProfile(me);
        const all = await workflowService.listWorkspaces(me.id);
        const { startup, memberRole } = currentWorkspace(all);
        setWorkspaces(all);
        setStartup(startup);
        setManages(memberRole === "owner" || memberRole === "admin");
      } catch (e) {
        console.error("Failed to initialize workspace:", e);
      } finally {
        setLoading(false);
      }
    })();
  }, [setStartup]);

  return (
    <AppShell profile={profile} manages={manages}>
      {loading ? (
        <div role="status" aria-label="Loading" className="flex justify-center py-32">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-white/20 border-t-white" />
        </div>
      ) : (
        <>
          {current && <StartupSwitcher workspaces={workspaces} currentId={current.id} />}
          {children}
        </>
      )}
    </AppShell>
  );
}
