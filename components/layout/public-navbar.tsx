"use client";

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
    // A floating slab with keys on it, like the signed-in navigation. The bar is just short of
    // opaque: under a fully opaque one, software-rendered Chrome also cuts the same strip off
    // the bottom of the 3D canvas behind it.
    <header className="fixed inset-x-0 top-0 z-50 px-2 pt-2 text-cloud sm:px-4 sm:pt-3">
      <nav
        aria-label="Primary navigation"
        className="relative mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#24272c]/[0.985] pl-4 pr-2 shadow-[inset_0_1px_0_rgba(255,255,255,.1),0_5px_0_#131518,0_24px_34px_-18px_rgba(0,0,0,.75)] sm:h-[60px] sm:pl-6 sm:pr-3"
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
        <div className="hidden lg:flex items-center gap-1 text-[15px] text-on-surface-variant">
          {NAV_LINKS.map((link) => {
            const isActive = pathname.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={isActive ? "page" : undefined}
                className={`flex h-10 items-center whitespace-nowrap rounded-xl px-3.5 transition-[transform,color,background-color,box-shadow] duration-150 active:translate-y-0.5 ${
                  isActive
                    ? "-translate-y-0.5 bg-cloud font-semibold text-graphite shadow-[inset_0_1px_0_#fff,0_4px_0_#ffd23f,0_12px_14px_-6px_rgba(0,0,0,.7)]"
                    : "hover:-translate-y-0.5 hover:bg-white/10 hover:text-white hover:shadow-[inset_0_1px_0_rgba(255,255,255,.12),0_3px_0_#131518]"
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
            className="lg:hidden inline-flex items-center justify-center w-11 h-11 rounded-xl border border-white/10 bg-white/5 text-white hover:bg-white/10 transition-colors"
          >
            <span aria-hidden="true" className="material-symbols-outlined text-[22px]">
              {menuOpen ? "close" : "menu"}
            </span>
          </button>
        </div>
      </nav>

      {/* Mobile Dropdown Drawer */}
      {menuOpen && (
        <div
          id="public-mobile-menu"
          className="lg:hidden mx-auto mt-3 max-w-7xl rounded-2xl border border-white/10 bg-[#24272c] p-3 space-y-2 shadow-[inset_0_1px_0_rgba(255,255,255,.1),0_5px_0_#131518,0_24px_34px_-10px_rgba(0,0,0,.8)] animate-in fade-in slide-in-from-top-2 duration-150"
        >
          <div className="flex flex-col space-y-1">
            {NAV_LINKS.map((link) => {
              const isActive = pathname.startsWith(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMenuOpen(false)}
                  aria-current={isActive ? "page" : undefined}
                  className={`px-3 py-3 rounded-xl text-base font-medium transition-colors ${
                    isActive
                      ? "bg-cloud text-graphite font-semibold shadow-[0_3px_0_#ffd23f]"
                      : "text-on-surface-variant hover:bg-white/5 hover:text-white"
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </div>
          {isAuthenticated ? (
            <div className="pt-3 border-t border-white/10">
              <Link
                href="/home"
                onClick={() => setMenuOpen(false)}
                className="block py-3 text-center rounded-xl bg-primary text-on-primary text-sm font-semibold hover:bg-white transition-colors"
              >
                Go to dashboard
              </Link>
            </div>
          ) : (
          <div className="pt-3 border-t border-white/10 grid grid-cols-2 gap-3">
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
