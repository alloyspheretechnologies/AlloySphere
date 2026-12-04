import { TopNav } from "@/components/workspace/top-nav";
import { SideNav } from "@/components/workspace/side-nav";
import { ThreeBackground } from "@/components/ui/three-background";
import { MobileBottomNav } from "@/components/workspace/mobile-bottom-nav";
import { MobileDrawer } from "@/components/workspace/mobile-drawer";
import { PublicNavbar, PublicFooter } from "@/components/layout/public-shell";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  let user: { id: string } | null = null;
  let profile = null;

  try {
    const supabase = await createSupabaseServerClient();
    // getClaims() checks the session JWT locally when the project uses
    // asymmetric signing keys, instead of calling Supabase Auth on every render.
    const { data } = await supabase.auth.getClaims();
    user = data?.claims?.sub ? { id: data.claims.sub } : null;

    if (user) {
      const { data: prof } = await supabase
        .from("profiles")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle();
      profile = prof;
    }
  } catch {
    // Render public shell gracefully if session check fails
  }

  if (!user) {
    return (
      <div className="flex flex-col min-h-screen bg-black text-foreground">
        <PublicNavbar />
        <main className="flex-1 min-w-0 w-full pt-24 pb-16 px-4 sm:px-6 lg:px-8">
          {children}
        </main>
        <PublicFooter />
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-screen bg-transparent text-foreground">
      <ThreeBackground />
      <TopNav />
      <div className="flex flex-1 pt-12 md:pt-20 pb-[72px] md:pb-0">
        <SideNav />
        <main className="flex-1 min-w-0 w-full md:ml-64 p-3 sm:p-4 lg:p-8">
          {children}
        </main>
      </div>

      {/* Mobile only components */}
      <MobileBottomNav role={profile?.role || null} />
      <MobileDrawer profile={profile} />
    </div>
  );
}
