import { OptimizedImage } from "@/components/shared/optimized-image";
import styles from "./nav.module.css";

export interface NavProfile {
  name?: string | null;
  avatar_url?: string | null;
}

/** The signed-in person's picture, or their initials, at navigation icon size. */
export function NavAvatar({ profile }: { profile: NavProfile | null }) {
  return (
    <span aria-hidden="true" className={styles.me}>
      {profile?.avatar_url ? (
        <OptimizedImage src={profile.avatar_url} alt="" width={28} height={28} className="h-full w-full object-cover" />
      ) : (
        (profile?.name || "U").substring(0, 2).toUpperCase()
      )}
    </span>
  );
}
