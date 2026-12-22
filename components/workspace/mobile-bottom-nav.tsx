"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function MobileBottomNav({ role }: { role: string | null }) {
  const pathname = usePathname();

  const navItems = [
    { icon: "home", label: "Home", href: "/home" },
    role === "founder"
      ? { icon: "rocket_launch", label: "Startup", href: "/startup" }
      : role === "investor"
      ? { icon: "explore", label: "Deal Flow", href: "/discover" }
      : { icon: "work", label: "Jobs", href: "/jobs" },
    role === "founder" || role === "investor"
      ? { icon: "handshake", label: "Pitches", href: "/pitch-requests" }
      : { icon: "description", label: "Applied", href: "/applications" },
    { icon: "chat", label: "Messages", href: "/messages" },
    { icon: "menu", label: "More", href: "#drawer", action: "drawer" }
  ];

  return (
    <nav aria-label="Quick navigation" className="md:hidden fixed bottom-0 left-0 w-full bg-surface-container border-t border-white/10 z-50 px-1 pb-safe pt-1">
      <div className="flex justify-around items-center">
        {navItems.map((item) => {
          if (item.action === "drawer") {
            return (
              <button key={item.label} id="mobile-drawer-trigger" onClick={() => window.dispatchEvent(new CustomEvent('open-mobile-drawer'))} className="flex flex-col items-center justify-center flex-1 py-1.5 text-on-surface-variant hover:text-white transition-colors min-h-0">
                <span aria-hidden="true" className="material-symbols-outlined text-[22px] mb-0.5">{item.icon}</span>
                <span className="text-[11px] font-medium leading-tight">{item.label}</span>
              </button>
            );
          }

          const isActive = pathname.startsWith(item.href);
          return (
            <Link
              key={item.label}
              href={item.href}
              aria-current={isActive ? "page" : undefined}
              className={`flex flex-col items-center justify-center flex-1 py-1.5 transition-colors min-h-0 ${
                isActive ? "text-white" : "text-on-surface-variant hover:text-white"
              }`}
            >
              <div className={`px-3 py-0.5 rounded-full mb-0.5 transition-colors ${isActive ? 'bg-primary text-on-primary' : ''}`}>
                <span aria-hidden="true" className="material-symbols-outlined text-[22px]" style={{ fontVariationSettings: isActive ? "'FILL' 1" : "'FILL' 0" }}>
                  {item.icon}
                </span>
              </div>
              <span className={`text-[11px] leading-tight ${isActive ? 'font-bold' : 'font-medium'}`}>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
