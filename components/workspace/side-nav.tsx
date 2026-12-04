"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { profileService } from "@/lib/services/profile.service";
import { getNavSections, isNavItemActive } from "@/lib/navigation";

export function SideNav() {
  const pathname = usePathname();
  const [role, setRole] = useState<string | null>(null);

  useEffect(() => {
    profileService.getCurrentProfile().then(({ data }) => {
      if (data) {
        setRole(data.role || null);
      }
    });
  }, []);

  const menus = getNavSections(role);

  return (
    <aside
      aria-label="Sidebar navigation"
      className="fixed left-0 top-0 flex flex-col pt-20 pb-8 z-40 bg-surface-container-low/40 backdrop-blur-2xl border-r border-white/5 shadow-2xl h-screen w-64 hidden md:flex"
    >
      <div className="flex-1 overflow-y-auto mt-6 px-3 flex flex-col gap-1 custom-scrollbar">
        {menus.map((section, idx) => (
          <div key={section.title} className={idx > 0 ? "mt-4" : ""}>
            <div className="text-xs font-semibold text-on-surface-variant/50 px-4 py-2 uppercase tracking-wider mb-1">
              {section.title}
            </div>
            {section.items.map((item) => {
              const isActive = isNavItemActive(pathname, item.href);
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={`py-3 px-4 flex items-center gap-3 rounded-lg transition-colors justify-between ${
                    isActive
                      ? "bg-secondary-container/20 text-primary border-l-2 border-primary rounded-l-none rounded-r-lg"
                      : "text-on-surface-variant hover:bg-white/5 hover:text-on-surface"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span
                      aria-hidden="true"
                      className="material-symbols-outlined"
                      style={isActive ? { fontVariationSettings: "'FILL' 1" } : undefined}
                    >
                      {item.icon}
                    </span>
                    <span className={`text-sm ${isActive ? "font-semibold" : ""}`}>
                      {item.label}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        ))}
      </div>

      <div className="mt-auto px-4 flex flex-col gap-1 pt-4 border-t border-white/5">
        <Link
          href="/profile"
          aria-current={pathname === "/profile" ? "page" : undefined}
          className={`py-3 px-4 flex items-center gap-3 rounded-lg transition-colors ${
            pathname === "/profile"
              ? "bg-secondary-container/20 text-primary border-l-2 border-primary rounded-l-none rounded-r-lg"
              : "text-on-surface-variant hover:bg-white/5 hover:text-on-surface"
          }`}
        >
          <span aria-hidden="true" className="material-symbols-outlined text-[20px]">
            person
          </span>
          <span className="text-sm">Profile</span>
        </Link>
        <Link
          href="/settings"
          aria-current={pathname.startsWith("/settings") ? "page" : undefined}
          className={`py-3 px-4 flex items-center gap-3 rounded-lg transition-colors ${
            pathname.startsWith("/settings")
              ? "bg-secondary-container/20 text-primary border-l-2 border-primary rounded-l-none rounded-r-lg"
              : "text-on-surface-variant hover:bg-white/5 hover:text-on-surface"
          }`}
        >
          <span aria-hidden="true" className="material-symbols-outlined text-[20px]">
            settings
          </span>
          <span className="text-sm">Settings</span>
        </Link>
      </div>
    </aside>
  );
}
