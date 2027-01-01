"use client";

import { chooseStartup, type WorkspaceContext } from "@/lib/services/workflow.service";

/** For people who own or work in more than one startup: which one the workspace shows. */
export function StartupSwitcher({ workspaces, currentId }: { workspaces: WorkspaceContext[]; currentId: string }) {
  if (workspaces.length < 2) return null;
  return (
    <div className="mb-2 mt-3 flex flex-wrap items-center gap-x-3 gap-y-1">
      <label htmlFor="startup-switcher" className="text-sm font-medium text-on-surface-variant">Startup</label>
      <select
        id="startup-switcher"
        value={currentId}
        onChange={(e) => {
          chooseStartup(e.target.value);
          // Every workspace page loads its own data, so start them all again.
          window.location.reload();
        }}
        className="min-h-11 min-w-0 max-w-full rounded-lg border border-white/30 bg-surface-container-high px-3 text-base font-semibold text-white"
      >
        {workspaces.map(({ startup, memberRole }) => (
          <option key={startup!.id} value={startup!.id}>
            {startup!.name}{memberRole === "owner" ? "" : ` (${memberRole})`}
          </option>
        ))}
      </select>
    </div>
  );
}
