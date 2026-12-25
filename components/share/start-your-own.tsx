"use client";

import Link from "next/link";
import { useAuthStore } from "@/lib/store/useAuthStore";

/** For visitors who opened someone's shared link: they can put their own project up too. */
export function StartYourOwn() {
  const { isAuthenticated, loading } = useAuthStore();
  if (loading || isAuthenticated) return null;
  return (
    <aside aria-labelledby="start-your-own" className="mt-14 rounded-[28px] bg-sunshine p-6 text-graphite sm:p-10">
      <h2 id="start-your-own" className="display max-w-[18ch] text-[clamp(1.7rem,3.6vw,2.8rem)]">
        Building something too?
      </h2>
      <div className="mt-4 flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <p className="max-w-[32rem] text-lg leading-relaxed">
          Put your project on a page like this one, say who you need, and send one link to people who can help. It&apos;s free.
        </p>
        <Link href="/role-selection" className="inline-flex min-h-12 shrink-0 items-center self-start rounded-lg bg-graphite px-6 font-semibold text-cloud sm:self-auto">
          Put your project up
        </Link>
      </div>
    </aside>
  );
}
