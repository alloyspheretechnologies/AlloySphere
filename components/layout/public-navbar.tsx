"use client";

import { Icon } from "@/components/ui/icon";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BrandMark } from "@/components/layout/brand-mark";
import { useAuthStore } from "@/lib/store/useAuthStore";

const NAV_LINKS = [
  { href: "/discover", label: "Startups" },
  { href: "/opportunities", label: "Open roles" },
  { href: "/insights", label: "Guides" },
  { href: "/pricing", label: "Pricing" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
];

export function PublicNavbar() {
  const pathname = usePathname();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const [openPath, setOpenPath] = useState<string | null>(null);
  const menuOpen = openPath === pathname;
  const setMenuOpen = (next: boolean | ((prev: boolean) => boolean)) => {
    setOpenPath((prev) => {
      const wasOpen = prev === pathname;
      const shouldOpen = typeof next === "function" ? next(wasOpen) : next;
      return shouldOpen ? pathname : null;
    });
  };

  // Close on Escape key
  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenPath(null);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [menuOpen]);

  return (
    // Just short of opaque: under a fully opaque bar, software-rendered Chrome also cuts the
    // same strip off the bottom of the 3D canvas behind it.
    <header className="fixed inset-x-0 top-0 z-50 bg-graphite/[0.985] text-cloud">
      <nav
        aria-label="Primary navigation"
        className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-5 sm:px-8 lg:h-[72px] lg:px-12"
      >
        <Link
          href="/"
          aria-label="AlloySphere Home"
          className="flex items-center gap-2 shrink-0 min-h-[44px]"
        >
          <BrandMark className="h-6 w-6 text-primary" />
          <span className="text-lg font-bold tracking-tight text-white [font-stretch:112%]">AlloySphere</span>
        </Link>

        {/* Desktop Nav */}
        <div className="hidden h-full items-center gap-7 text-[15px] text-on-surface-variant lg:flex">
          {NAV_LINKS.map((link) => {
            const isActive = pathname.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={isActive ? "page" : undefined}
                className={`relative flex h-full items-center whitespace-nowrap transition-colors ${
                  isActive
                    ? "font-semibold text-white after:absolute after:inset-x-0 after:bottom-0 after:h-[3px] after:bg-sunshine"
                    : "hover:text-white"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </div>

        {/* Desktop Auth + Mobile Hamburger */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {isAuthenticated ? (
            <Link
              href="/home"
              className="hidden sm:inline-flex items-center px-4 py-2 bg-primary text-on-primary rounded-lg font-semibold hover:bg-white transition-colors text-sm min-h-[40px]"
            >
              Go to dashboard
            </Link>
          ) : (
            <>
              <Link
                href="/login"
                className="hidden sm:inline-flex items-center text-sm font-semibold text-on-surface-variant hover:text-white transition-colors px-3 py-2 min-h-[40px]"
              >
                Sign in
              </Link>
              <Link
                href="/role-selection"
                className="hidden sm:inline-flex items-center px-4 py-2 bg-primary text-on-primary rounded-lg font-semibold hover:bg-white transition-colors text-sm min-h-[40px]"
              >
                Start free
              </Link>
            </>
          )}

          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            aria-controls="public-mobile-menu"
            aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
            className="lg:hidden inline-flex items-center justify-center w-11 h-11 text-white"
          >
            <Icon name={menuOpen ? "close" : "menu"} className="text-[22px]" />
          </button>
        </div>
      </nav>

      {/* Mobile Dropdown Drawer */}
      {menuOpen && (
        <div
          id="public-mobile-menu"
          className="border-t border-white/10 bg-graphite px-5 pb-6 pt-2 sm:px-8 lg:hidden animate-in fade-in duration-150"
        >
          <div className="flex flex-col divide-y divide-white/10">
            {NAV_LINKS.map((link) => {
              const isActive = pathname.startsWith(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMenuOpen(false)}
                  aria-current={isActive ? "page" : undefined}
                  className={`flex min-h-14 items-center text-xl ${isActive ? "font-semibold text-sunshine" : "font-medium text-white"}`}
                >
                  {link.label}
                </Link>
              );
            })}
          </div>
          {isAuthenticated ? (
            <div className="mt-4">
              <Link
                href="/home"
                onClick={() => setMenuOpen(false)}
                className="block py-3 text-center rounded-xl bg-primary text-on-primary text-sm font-semibold hover:bg-white transition-colors"
              >
                Go to dashboard
              </Link>
            </div>
          ) : (
          <div className="mt-4 grid grid-cols-2 gap-3">
            <Link
              href="/login"
              onClick={() => setMenuOpen(false)}
              className="py-3 text-center rounded-xl border border-white/15 text-sm font-semibold text-white hover:bg-white/10 transition-colors"
            >
              Sign in
            </Link>
            <Link
              href="/role-selection"
              onClick={() => setMenuOpen(false)}
              className="py-3 text-center rounded-xl bg-primary text-on-primary text-sm font-semibold hover:bg-white transition-colors"
            >
              Start free
            </Link>
          </div>
          )}
        </div>
      )}
    </header>
  );
}
