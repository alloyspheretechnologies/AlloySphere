import type { Metadata } from "next";
import { NOINDEX_ROBOTS } from "@/lib/seo/config";
import { JoinStartupClient } from "./join-client";

export const metadata: Metadata = {
  title: "Join a startup team | AlloySphere",
  robots: NOINDEX_ROBOTS,
};

export default async function JoinPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <JoinStartupClient token={token} />;
}
