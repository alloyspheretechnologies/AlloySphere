import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { NOINDEX_ROBOTS } from "@/lib/seo/config";

export const metadata: Metadata = {
  title: "Dashboard",
  robots: NOINDEX_ROBOTS,
};

export default function DashboardRedirectPage() {
  redirect("/home");
}
