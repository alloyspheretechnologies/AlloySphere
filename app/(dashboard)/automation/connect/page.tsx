import Link from "next/link";
import { ConsentForm } from "@/components/automation/consent-form";
import { uuidLike } from "@/lib/automation/types";
import { getAuthRequest, isLoopback } from "@/lib/mcp/oauth";
import { getProfileContext } from "@/lib/security/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/** "Allow Claude to connect?" An AI app sends the founder here (see /api/oauth/authorize). */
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
  if (ctx.profile.role !== "founder") {
    return (
      <Notice title="The connector is for founders">
        Claude and Codex can connect to founder accounts for now. You can still use AI inside AlloySphere, or do everything by hand.
      </Notice>
    );
  }
  return (
    <ConsentForm
      requestId={request.id}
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
        Open AI Automation
      </Link>
    </div>
  );
}
