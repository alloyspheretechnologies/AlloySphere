"use client";

import Link from "next/link";
import { useAuthStore } from "@/lib/store/useAuthStore";

/** Shown when the signed-in user neither owns nor belongs to a startup yet. */
export function NoWorkspace() {
  const { role } = useAuthStore();
  const isFounder = role === "founder";

  return (
    <div className="flex items-center justify-center py-20">
      <div className="glass-panel p-8 sm:p-12 rounded-2xl border border-white/10 text-center max-w-md">
        <span aria-hidden="true" className="material-symbols-outlined text-[48px] text-on-surface-variant mb-4 block" style={{ fontVariationSettings: "'FILL' 1" }}>
          grid_view
        </span>
        <h2 className="text-xl font-bold mb-2">No workspace yet</h2>
        <p className="text-sm text-on-surface-variant mb-6">
          {isFounder
            ? "Create your startup to get a workspace for your team, hiring and investor conversations."
            : "You get a workspace when a startup accepts your application. Find a team to build with."}
        </p>
        <Link
          href={isFounder ? "/startup/create" : "/jobs"}
          className="px-6 py-2 bg-primary text-on-primary rounded-xl text-sm font-semibold hover:bg-primary/90 transition-all inline-block"
        >
          {isFounder ? "Create your startup" : "Browse open roles"}
        </Link>
      </div>
    </div>
  );
}
