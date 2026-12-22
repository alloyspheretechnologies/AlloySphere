import type { ReactNode } from "react";
import { RoleCover } from "@/components/alloy/role-cover";
import { OptimizedImage } from "@/components/shared/optimized-image";

/** Opening of every person's page: their piece of the sphere, their face, their name. */
export function ProfileTop({
  role,
  name,
  avatarUrl,
  headline,
  meta,
  children,
}: {
  role: string;
  name: string | null;
  avatarUrl: string | null;
  headline?: ReactNode;
  meta?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="mb-8 border-b-2 border-white pb-7">
      <RoleCover role={role} className="relative h-36 rounded-[28px] sm:h-52" />
      <div className="relative -mt-12 flex flex-col gap-x-8 gap-y-5 px-1 sm:-mt-16 sm:px-8 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          {avatarUrl ? (
            <OptimizedImage
              src={avatarUrl}
              alt={`${name || "Member"} avatar`}
              width={128}
              height={128}
              className="h-24 w-24 rounded-full border-[5px] border-cloud object-cover sm:h-32 sm:w-32"
            />
          ) : (
            <div
              aria-hidden="true"
              className="flex h-24 w-24 items-center justify-center rounded-full border-[5px] border-cloud bg-sunshine text-3xl font-bold text-graphite sm:h-32 sm:w-32 sm:text-4xl"
            >
              {(name || "M").slice(0, 2).toUpperCase()}
            </div>
          )}
          <h1 className="display mt-4 text-[clamp(2rem,4.4vw,3.4rem)]">{name || "Member"}</h1>
          {headline && <p className="mt-2 text-lg">{headline}</p>}
          {meta && <p className="mt-1 text-on-surface-variant">{meta}</p>}
        </div>
        {children && <div className="flex flex-wrap gap-3 md:pb-1">{children}</div>}
      </div>
    </header>
  );
}

export const actionButton =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-5 text-[15px] font-semibold text-on-primary disabled:opacity-50";
export const quietButton =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-white/30 px-5 text-[15px] font-semibold text-white transition-colors hover:border-white disabled:opacity-50";
