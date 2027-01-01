"use client";

import Link from "next/link";
import { useAuthStore } from "@/lib/store/useAuthStore";

/** The apply button on a role's public page. Founder accounts hire, so they get a way to their own roles instead. */
export function ApplyLink({ roleId }: { roleId: string }) {
  const isFounder = useAuthStore((s) => s.role === "founder");
  if (isFounder) {
    return (
      <div className="rounded-lg border border-white/20 p-5">
        <p>Founder accounts can&apos;t apply for roles.</p>
        <Link href="/workspace/recruitment" className="mt-2 inline-flex min-h-10 items-center font-semibold underline underline-offset-4">
          Manage your own roles
        </Link>
      </div>
    );
  }
  return (
    <Link href={`/jobs?apply=${roleId}`} className="flex min-h-13 items-center justify-center rounded-lg bg-primary px-6 text-base font-semibold text-on-primary">
      Apply for this role
    </Link>
  );
}
