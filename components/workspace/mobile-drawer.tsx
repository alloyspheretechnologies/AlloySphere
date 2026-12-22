"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { SlideOver } from "@/components/shared/slide-over";
import { useAuthStore } from "@/lib/store/useAuthStore";
import type { NavGroup } from "@/lib/navigation";
import { NavList, NavYou, type NavProfile } from "./nav-parts";
import styles from "./nav.module.css";

/** The full menu on phones and tablets, opened from the top bar. */
export function MobileDrawer({ profile, groups }: { profile: NavProfile | null; groups: NavGroup[] }) {
  const [openAt, setOpenAt] = useState<string | null>(null);
  const pathname = usePathname();
  const router = useRouter();
  const { logout } = useAuthStore();

  useEffect(() => {
    const open = () => setOpenAt(pathname);
    window.addEventListener("open-mobile-drawer", open);
    return () => window.removeEventListener("open-mobile-drawer", open);
  }, [pathname]);

  const signOut = async () => {
    setOpenAt(null);
    await logout();
    router.push("/");
  };

  return (
    // Going to another page closes it.
    <SlideOver open={openAt === pathname} onClose={() => setOpenAt(null)} title="Menu" width="sm" side="left">
      <div className={styles.sheet}>
        <NavList label="Menu" groups={groups} className="flex-1 px-3 py-3" />
        <button type="button" onClick={signOut} className="mx-6 mb-3 min-h-11 self-start text-[15px] text-[#b9bdc5] underline-offset-4 hover:text-cloud hover:underline">
          Log out
        </button>
        <NavYou profile={profile} />
      </div>
    </SlideOver>
  );
}
