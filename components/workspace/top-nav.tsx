"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { profileService } from "@/lib/services/profile.service";
import { NotificationCenter } from "./notification-center";
import { OptimizedImage } from "@/components/shared/optimized-image";

interface TopNavProps {
  onMenuToggle?: () => void;
}

export function TopNav({ onMenuToggle }: TopNavProps) {
  const [profile, setProfile] = useState<any>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  useEffect(() => {
    const loadData = async () => {
      const { data: profData } = await profileService.getCurrentProfile();
      if (!profData) return;
      setProfile(profData);
    };
    loadData();
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (window.innerWidth < 768) {
          setMobileSearchOpen(true);
        } else {
          searchInputRef.current?.focus();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    setMobileSearchOpen(false);
    router.push(q ? `/discover?q=${encodeURIComponent(q)}` : "/discover");
  };

  const handleMobileMenu = () => {
    if (onMenuToggle) {
      onMenuToggle();
    } else {
      window.dispatchEvent(new CustomEvent("open-mobile-drawer"));
    }
  };

  return (
    <header className="bg-background/85 backdrop-blur-xl w-full z-50 fixed top-0 border-b border-white/10 shadow-[0_0_20px_rgba(0,0,0,0.25)]">
      <nav
        aria-label="Workspace top navigation"
        className="flex justify-between items-center w-full px-3 sm:px-6 md:px-8 py-1.5 md:py-2 max-w-[1920px] mx-auto gap-2"
      >
        <div className="flex items-center gap-2 sm:gap-4 shrink-0">
          <button
            type="button"
            onClick={handleMobileMenu}
            aria-label="Open navigation menu"
            className="md:hidden p-2 hover:bg-white/5 rounded-xl transition-colors text-on-surface-variant hover:text-white inline-flex items-center justify-center min-w-[40px] min-h-[40px]"
          >
            <span aria-hidden="true" className="material-symbols-outlined text-[22px]">
              menu
            </span>
          </button>

          <Link
            href="/"
            aria-label="AlloySphere Home"
            className="flex items-center gap-2 md:gap-3 min-h-[40px]"
          >
            <span
              aria-hidden="true"
              className="material-symbols-outlined text-primary text-xl md:text-3xl"
              style={{ fontVariationSettings: "'FILL' 1" }}
            >
              change_history
            </span>
            <span className="hidden sm:inline text-xl md:text-2xl font-bold text-primary">
              AlloySphere
            </span>
          </Link>
        </div>

        <form
          onSubmit={handleSearchSubmit}
          className="flex-1 max-w-2xl mx-4 md:mx-8 hidden md:block"
        >
          <div className="relative group">
            <span
              aria-hidden="true"
              className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-on-surface-variant"
            >
              search
            </span>
            <input
              ref={searchInputRef}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Search startups and ecosystem"
              className="w-full bg-surface-container-high/50 border border-white/10 rounded-full py-2 pl-12 pr-16 text-sm text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all placeholder:text-on-surface-variant/50 hover:border-white/20"
              placeholder="Search startups, industries..."
              type="search"
            />
            <div
              aria-hidden="true"
              className="absolute right-4 top-1/2 -translate-y-1/2 flex items-center gap-1 opacity-50 pointer-events-none"
            >
              <span className="text-xs border border-white/20 rounded px-1.5 py-0.5">
                ⌘
              </span>
              <span className="text-xs border border-white/20 rounded px-1.5 py-0.5">
                K
              </span>
            </div>
          </div>
        </form>

        <div className="flex items-center gap-1 sm:gap-2 md:gap-4 shrink-0">
          <button
            type="button"
            onClick={() => setMobileSearchOpen((prev) => !prev)}
            aria-expanded={mobileSearchOpen}
            aria-label="Toggle search"
            className="md:hidden p-2 hover:bg-white/5 rounded-full transition-colors inline-flex items-center justify-center min-w-[40px] min-h-[40px]"
          >
            <span
              aria-hidden="true"
              className="material-symbols-outlined text-on-surface-variant text-[22px]"
            >
              {mobileSearchOpen ? "close" : "search"}
            </span>
          </button>

          <NotificationCenter />

          <Link
            href="/profile"
            aria-label="View your profile"
            className="flex items-center gap-2 md:gap-3 p-1 md:pr-3 hover:bg-white/5 rounded-full transition-all duration-300 border border-transparent hover:border-white/10"
          >
            {profile?.avatar_url ? (
              <OptimizedImage
                src={profile.avatar_url}
                alt={`${profile?.name || "User"} profile avatar`}
                width={32}
                height={32}
                className="w-7 h-7 md:w-8 md:h-8 rounded-full object-cover border border-primary/30"
              />
            ) : (
              <div className="w-7 h-7 md:w-8 md:h-8 rounded-full bg-white/10 flex items-center justify-center border border-primary/30 font-bold text-xs text-white">
                {(profile?.name || "U").substring(0, 2).toUpperCase()}
              </div>
            )}
            <div className="hidden md:block text-left">
              <div className="text-xs font-semibold text-on-surface">
                {profile?.name || "Account"}
              </div>
              <div className="text-[10px] text-on-surface-variant capitalize">
                {profile?.role?.replace("_", " ") || ""}
              </div>
            </div>
          </Link>
        </div>
      </nav>

      {/* Mobile expandable search bar */}
      {mobileSearchOpen && (
        <form
          onSubmit={handleSearchSubmit}
          className="md:hidden px-3 pb-3 pt-1 border-t border-white/5 flex gap-2"
        >
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            autoFocus
            aria-label="Search startups"
            placeholder="Search startups..."
            className="flex-1 min-w-0 bg-surface-container-high border border-white/10 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-white/30"
          />
          <button
            type="submit"
            className="px-4 py-2 bg-primary text-on-primary rounded-xl text-xs font-semibold shrink-0"
          >
            Search
          </button>
        </form>
      )}
    </header>
  );
}
