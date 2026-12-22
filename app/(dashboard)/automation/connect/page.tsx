import Link from "next/link";
import { ConsentForm } from "@/components/automation/consent-form";
import { uuidLike } from "@/lib/automation/types";
import { getAuthRequest, isConnectorRole, isLoopback } from "@/lib/mcp/oauth";
import { getProfileContext } from "@/lib/security/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/** "Allow Claude to connect?" An AI app sends the person here (see /api/oauth/authorize). */
export default async function ConnectPage({ searchParams }: { searchParams: Promise<{ request?: string | string[] }> }) {
  const { request: id } = await searchParams;
  const ctx = await getProfileContext();
  const valid = typeof id === "string" && uuidLike.safeParse(id).success;
  const request = ctx && valid ? await getAuthRequest(await createSupabaseAdminClient(), id) : null;

  if (!ctx || !request) {
    return (
      <Notice title="This connection request has expired">
        Go back to your AI app and connect AlloySphere again. The link works for 30 minutes and only once.
      </Notice>
    );
  }
  if (!isConnectorRole(ctx.profile.role) || !ctx.profile.onboarding_complete) {
    return (
      <Notice title="Finish setting up your account first">
        Choose whether you are a founder, talent or investor and complete your profile. Then connect again from your AI app.
      </Notice>
    );
  }
  return (
    <ConsentForm
      requestId={request.id}
      role={ctx.profile.role}
      appName={request.client?.name ?? "An AI app"}
      host={new URL(request.redirect_uri).host}
      onThisComputer={isLoopback(request.redirect_uri)}
    />
  );
}

function Notice({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="max-w-lg mx-auto mt-10 glass-panel rounded-2xl border border-white/10 p-6 sm:p-8 text-center">
      <h1 className="text-xl font-bold text-white">{title}</h1>
      <p className="text-sm text-on-surface-variant mt-3">{children}</p>
      <Link href="/automation" className="inline-block mt-6 px-5 py-2.5 rounded-xl bg-primary text-on-primary text-sm font-semibold hover:bg-primary/90">
        Open Connect your AI
      </Link>
    </div>
  );
}
