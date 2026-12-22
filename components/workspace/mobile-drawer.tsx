"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { NavArt } from "@/components/alloy/art";
import { SlideOver } from "@/components/shared/slide-over";
import { OptimizedImage } from "@/components/shared/optimized-image";
import { useAuthStore } from "@/lib/store/useAuthStore";
import { getNavSections, isNavItemActive } from "@/lib/navigation";

export function MobileDrawer({ profile }: { profile: any }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const { logout } = useAuthStore();
  const role = profile?.role;

  useEffect(() => {
    const handleDrawerOpen = () => setOpen(true);
    window.addEventListener("open-mobile-drawer", handleDrawerOpen);
    setOpen(false);
    return () => {
      window.removeEventListener("open-mobile-drawer", handleDrawerOpen);
    };
  }, [pathname]);

  const handleLogout = async () => {
    setOpen(false);
    await logout();
    router.push("/");
  };

  const sections = getNavSections(role);

  return (
    <SlideOver open={open} onClose={() => setOpen(false)} title="Menu" width="sm">
      <div className="flex flex-col h-full">
        {/* Profile Header */}
        <div className="p-4 border-b border-white/10 flex items-center gap-4">
          {profile?.avatar_url ? (
            <OptimizedImage
              src={profile.avatar_url}
              alt={`${profile?.name || "User"} avatar`}
              width={48}
              height={48}
              className="w-12 h-12 rounded-full object-cover border-2 border-primary"
            />
          ) : (
            <div className="w-12 h-12 rounded-full bg-white/10 flex items-center justify-center text-lg font-bold text-white border-2 border-primary">
              {(profile?.name || "U").substring(0, 2).toUpperCase()}
            </div>
          )}
          <div className="flex-1 min-w-0">
            <h3 className="font-bold text-white truncate">
              {profile?.name || "Account"}
            </h3>
            <p className="text-xs text-on-surface-variant capitalize">
              {profile?.role?.replace("_", " ")}
            </p>
          </div>
        </div>

        {/* Role-specific Navigation */}
        <nav aria-label="Mobile menu navigation" className="flex-1 overflow-y-auto p-4 space-y-5">
          {sections.map((section) => (
            <div key={section.title}>
              <h4 className="text-sm text-on-surface-variant mb-1 px-3">
                {section.title}
              </h4>
              <div className="space-y-0.5">
                {section.items.map((item) => {
                  const isActive = isNavItemActive(pathname, item.href);
                  return (
                    <Link
                      key={item.label}
                      href={item.href}
                      onClick={() => setOpen(false)}
                      aria-current={isActive ? "page" : undefined}
                      className={`flex items-center gap-4 px-3 py-2 min-h-12 rounded-xl transition-colors ${
                        isActive
                          ? "bg-[#30343b] text-white font-semibold shadow-[inset_0_1px_0_rgba(255,255,255,.13),0_2px_0_#121417]"
                          : "text-on-surface-variant hover:bg-white/5 hover:text-white"
                      }`}
                    >
                      <NavArt symbol={item.icon} size={30} />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}

          {/* Account Section */}
          <div>
            <h4 className="text-sm text-on-surface-variant mb-1 px-3">
              Account
            </h4>
            <div className="space-y-0.5">
              <Link
                href="/profile"
                onClick={() => setOpen(false)}
                className={`flex items-center gap-4 px-3 py-2 min-h-12 rounded-xl transition-colors ${
                  pathname === "/profile"
                    ? "bg-[#30343b] text-white font-semibold shadow-[inset_0_1px_0_rgba(255,255,255,.13),0_2px_0_#121417]"
                    : "text-on-surface-variant hover:bg-white/5 hover:text-white"
                }`}
              >
                <NavArt symbol="person" size={30} />
                <span className="text-sm">View profile</span>
              </Link>
              <Link
                href="/settings"
                onClick={() => setOpen(false)}
                className={`flex items-center gap-4 px-3 py-2 min-h-12 rounded-xl transition-colors ${
                  pathname.startsWith("/settings")
                    ? "bg-[#30343b] text-white font-semibold shadow-[inset_0_1px_0_rgba(255,255,255,.13),0_2px_0_#121417]"
                    : "text-on-surface-variant hover:bg-white/5 hover:text-white"
                }`}
              >
                <NavArt symbol="settings" size={30} />
                <span className="text-sm">Settings</span>
              </Link>
            </div>
          </div>
        </nav>

        {/* Logout */}
        <div className="p-4 border-t border-white/10">
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-3 p-3 rounded-xl hover:bg-red-500/10 text-red-400 transition-colors font-medium min-h-[44px]"
          >
            <span aria-hidden="true" className="material-symbols-outlined">
              logout
            </span>{" "}
            Log out
          </button>
        </div>
      </div>
    </SlideOver>
  );
}
