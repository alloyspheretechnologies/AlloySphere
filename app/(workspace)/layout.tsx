"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { profileService } from "@/lib/services/profile.service";
import { workflowService, type WorkspaceMemberRole } from "@/lib/services/workflow.service";
import { useWorkspaceStore } from "@/lib/store/useWorkspaceStore";
import { TopNav } from "@/components/workspace/top-nav";
import { NavRail } from "@/components/workspace/nav-rail";
import { MobileBottomNav } from "@/components/workspace/mobile-bottom-nav";
import { NavArt } from "@/components/alloy/art";
import { isNavItemActive } from "@/lib/navigation";
import { SlideOver } from "@/components/shared/slide-over";

const navItems = [
  { label: "Overview", href: "/workspace", icon: "grid_view", adminOnly: false },
  { label: "Team", href: "/workspace/team", icon: "group", adminOnly: false },
  { label: "Hiring", href: "/workspace/recruitment", icon: "work", adminOnly: true },
  { label: "Investor profile", href: "/workspace/fundraising", icon: "monitoring", adminOnly: true },
  { label: "Data room", href: "/workspace/data-room", icon: "folder_shared", adminOnly: true },
  { label: "Investor requests", href: "/pitch-requests", icon: "handshake", adminOnly: true },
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
  const [profile, setProfile] = useState<any>(null);
  const [memberRole, setMemberRole] = useState<WorkspaceMemberRole | null>(null);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  const initWorkspace = async () => {
    try {
      const { data: me } = await profileService.getCurrentProfile();
      if (!me) return;
      setProfile(me);

      const { startup: myStartup, memberRole: myRole } =
        await workflowService.getWorkspaceContext(me.id);

      setStartup(myStartup);
      setLocalStartup(myStartup);
      setMemberRole(myRole);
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
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-white/20 border-t-white rounded-full animate-spin" />
      </div>
    );
  }

  const items = navItems.filter((item) => !item.adminOnly || memberRole === "owner" || memberRole === "admin");
  const active = items.find((item) => isNavItemActive(pathname, item.href))?.href;

  return (
    <div className="min-h-screen bg-background text-on-surface">
      <TopNav onMenuToggle={() => setMobileMenuOpen(true)} />
      <NavRail
        label="Workspace navigation"
        sections={[
          { title: "", items: [{ icon: "home", label: "Back to home", href: "/home" }] },
          { title: localStartup?.name || "Workspace", items },
        ]}
        activeHref={active}
        profile={profile}
      />
      <MobileBottomNav role={profile?.role || null} profile={profile} />

      {/* Phone menu */}
        <SlideOver
          open={mobileMenuOpen}
          onClose={() => setMobileMenuOpen(false)}
          title={localStartup?.name || "Workspace"}
          width="sm"
        >
          <nav aria-label="Workspace menu" className="space-y-1 p-4">
            {[{ icon: "home", label: "Back to home", href: "/home" }, ...items].map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                aria-current={active === item.href ? "page" : undefined}
                className={`flex min-h-12 items-center gap-4 rounded-xl px-3 ${
                  active === item.href ? "bg-[#30343b] text-white font-semibold shadow-[inset_0_1px_0_rgba(255,255,255,.13),0_2px_0_#121417]" : "text-on-surface-variant hover:text-white"
                }`}
              >
                <NavArt symbol={item.icon} size={30} />
                {item.label}
              </Link>
            ))}
          </nav>
        </SlideOver>

      <main className="min-w-0 p-3 pb-24 pt-[72px] sm:px-4 md:ml-[96px] md:pb-12 md:pr-5 md:pt-[84px] min-[68.75rem]:ml-[264px]">{children}</main>
    </div>
  );
}
