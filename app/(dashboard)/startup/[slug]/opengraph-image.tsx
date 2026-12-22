import { stageName } from "@/lib/stage";
import { getPublicStartupBySlug, getStartupBadges } from "@/lib/seo/public-data";
import { OG_SIZE, renderShareCard } from "@/lib/og-card";

export const alt = "Startup profile on AlloySphere";
export const size = OG_SIZE;
export const contentType = "image/png";
export const revalidate = 3600;

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const startup = await getPublicStartupBySlug(slug);
  if (!startup) {
    return renderShareCard({ kicker: "Startup", title: "AlloySphere", subtitle: "Discover early-stage startups, roles and founders." });
  }
  const badges = (await getStartupBadges([startup.id]))[startup.id];
  return renderShareCard({
    kicker: "Startup",
    title: startup.name,
    subtitle: startup.description,
    chips: [
      startup.stage ? stageName(startup.stage) : "",
      startup.industry ?? "",
      badges?.verified ? "Verified" : "",
      badges?.cohortName ?? "",
    ],
  });
}
