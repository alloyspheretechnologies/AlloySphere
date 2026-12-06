"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { profileService } from "@/lib/services/profile.service";
import { workflowService, type WorkspaceMemberRole } from "@/lib/services/workflow.service";
import { useWorkspaceStore } from "@/lib/store/useWorkspaceStore";
import { TopNav } from "@/components/workspace/top-nav";
import { SlideOver } from "@/components/shared/slide-over";

const navItems = [
  { label: "Overview", href: "/workspace", icon: "grid_view", adminOnly: false },
  { label: "Team", href: "/workspace/team", icon: "group", adminOnly: false },
  { label: "Hiring", href: "/workspace/recruitment", icon: "work", adminOnly: true },
  { label: "Investor Profile", href: "/workspace/fundraising", icon: "monitoring", adminOnly: true },
  { label: "Data Room", href: "/workspace/data-room", icon: "folder_shared", adminOnly: true },
  { label: "Investor Requests", href: "/pitch-requests", icon: "handshake", adminOnly: true },
  { label: "Messages", href: "/messages", icon: "chat", adminOnly: false },
  { label: "Settings", href: "/workspace/settings", icon: "settings", adminOnly: true },
];

export default function WorkspaceGroupLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [loading, setLoading] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { setStartup } = useWorkspaceStore();
  const [localStartup, setLocalStartup] = useState<any>(null);
  const [memberRole, setMemberRole] = useState<WorkspaceMemberRole | null>(null);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  const initWorkspace = async () => {
    try {
      const { data: profile } = await profileService.getCurrentProfile();
      if (!profile) return;

      const { startup: myStartup, memberRole: role } =
        await workflowService.getWorkspaceContext(profile.id);

      setStartup(myStartup);
      setLocalStartup(myStartup);
      setMemberRole(role);
    } catch (e) {
      console.error("Failed to initialize workspace:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    initWorkspace();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-white/20 border-t-white rounded-full animate-spin" />
      </div>
    );
  }

  const renderNavLinks = (onSelect?: () => void) => (
    <nav className="flex-1 overflow-y-auto px-4 space-y-1 pb-6" aria-label="Workspace navigation">
      {navItems
        .filter((item) => !item.adminOnly || memberRole === "owner" || memberRole === "admin")
        .map((item) => {
        const isActive =
          item.href === "/workspace"
            ? pathname === "/workspace"
            : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onSelect}
            className={`flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all text-sm ${
              isActive
                ? "bg-white/10 text-white font-semibold shadow-glow"
                : "text-on-surface-variant hover:text-white hover:bg-white/5"
            }`}
            aria-current={isActive ? "page" : undefined}
          >
            <span
              aria-hidden="true"
              className="material-symbols-outlined text-[18px]"
              style={isActive ? { fontVariationSettings: "'FILL' 1" } : undefined}
            >
              {item.icon}
            </span>
            {item.label}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen bg-black text-on-surface flex flex-col font-sans overflow-x-hidden">
      <TopNav onMenuToggle={() => setMobileMenuOpen(true)} />
      <div className="flex-1 flex overflow-hidden pt-14 md:pt-[57px]">
        {/* Desktop Workspace Sidebar */}
        <aside className="w-64 border-r border-white/10 bg-surface-container flex flex-col pt-6 z-10 shrink-0 hidden md:flex">
          <div className="px-6 mb-6">
            <Link
              href="/home"
              className="text-xs font-semibold text-on-surface-variant hover:text-white flex items-center gap-1 transition-colors mb-4"
              aria-label="Back to Home"
            >
              <span aria-hidden="true" className="material-symbols-outlined text-[14px]">
                arrow_back
              </span>{" "}
              Back to Home
            </Link>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-white font-bold shadow-glow">
                {(localStartup?.name || "W").charAt(0)}
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-white truncate">
                  {localStartup?.name || "Workspace"}
                </div>
                <div className="text-[10px] text-on-surface-variant uppercase tracking-wider font-semibold">
                  Workspace
                </div>
              </div>
            </div>
          </div>
          {renderNavLinks()}
        </aside>

        {/* Mobile Workspace Drawer */}
        <SlideOver
          open={mobileMenuOpen}
          onClose={() => setMobileMenuOpen(false)}
          title={localStartup?.name || "Workspace"}
          width="sm"
        >
          <div className="flex flex-col h-full pt-4">
            <div className="px-4 mb-4">
              <Link
                href="/home"
                onClick={() => setMobileMenuOpen(false)}
                className="text-xs font-semibold text-on-surface-variant hover:text-white flex items-center gap-1 transition-colors py-2"
              >
                <span aria-hidden="true" className="material-symbols-outlined text-[14px]">
                  arrow_back
                </span>{" "}
                Back to Home
              </Link>
            </div>
            {renderNavLinks(() => setMobileMenuOpen(false))}
          </div>
        </SlideOver>

        {/* Main Content area */}
        <main className="flex-1 min-w-0 overflow-y-auto bg-black p-4 sm:p-6 md:p-8 custom-scrollbar relative">
          <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-emerald-500/10 rounded-full blur-[120px] pointer-events-none" />
          <div className="relative z-10 min-w-0">{children}</div>
        </main>
      </div>
    </div>
  );
}
