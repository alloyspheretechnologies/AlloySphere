"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { BrandMark } from "@/components/layout/brand-mark";
import { NavIcon } from "./nav-icon";
import { NotificationCenter } from "./notification-center";

const iconButton = "inline-flex h-11 w-11 items-center justify-center rounded-lg text-white";

/** Search and notifications, on the page's own ground. */
export function TopNav() {
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearching(true);
        // Focus once the field is on the page (it is hidden on phones until now).
        requestAnimationFrame(() => input.current?.focus());
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    setSearching(false);
    router.push(q ? `/discover?q=${encodeURIComponent(q)}` : "/discover");
  };

  return (
    <header className="sticky top-0 z-30 bg-background">
      <div className="mx-auto flex h-16 max-w-[1240px] items-center gap-1 px-3 sm:px-6 min-[68.75rem]:h-[76px] min-[68.75rem]:px-10">
        <button
          type="button"
          onClick={() => window.dispatchEvent(new CustomEvent("open-mobile-drawer"))}
          aria-label="Open navigation menu"
          className={`${iconButton} min-[68.75rem]:hidden`}
        >
          <NavIcon name="menu" size={26} />
        </button>
        <Link href="/home" aria-label="AlloySphere home" className={`${searching ? "hidden sm:flex" : "flex"} min-h-11 items-center gap-2 px-1 text-lg font-bold tracking-tight [font-stretch:114%] min-[68.75rem]:hidden`}>
          <BrandMark className="h-6 w-6" />
          AlloySphere
        </Link>
        <form role="search" onSubmit={submit} className={`${searching ? "flex" : "hidden sm:flex"} min-w-0 flex-1 items-center sm:ml-6 min-[68.75rem]:ml-0`}>
          <label className="flex h-11 w-full max-w-[26rem] items-center gap-3 rounded-lg border-b-2 border-transparent text-on-surface-variant focus-within:border-white">
            <NavIcon name="search" size={21} />
            <input
              ref={input}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onBlur={() => !query && setSearching(false)}
              aria-label="Search startups"
              placeholder="Search startups"
              className="h-full w-full min-w-0 bg-transparent text-base text-white outline-none placeholder:text-on-surface-variant"
            />
          </label>
        </form>
        <div className="ml-auto flex items-center">
          {!searching && (
            <button
              type="button"
              onClick={() => {
                setSearching(true);
                requestAnimationFrame(() => input.current?.focus());
              }}
              aria-label="Search"
              className={`${iconButton} sm:hidden`}
            >
              <NavIcon name="search" size={24} />
            </button>
          )}
          <NotificationCenter />
        </div>
      </div>
    </header>
  );
}
