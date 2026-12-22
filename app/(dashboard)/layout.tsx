import { AppShell } from "@/components/workspace/app-shell";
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
      <div className="flex flex-col min-h-screen bg-graphite">
        <PublicNavbar />
        <main className="theme-cloud ruled flex-1 min-w-0 w-full pt-24 pb-20 px-5 sm:px-8 lg:px-12">
          {children}
        </main>
        <PublicFooter />
      </div>
    );
  }

  return <AppShell profile={profile}>{children}</AppShell>;
}
