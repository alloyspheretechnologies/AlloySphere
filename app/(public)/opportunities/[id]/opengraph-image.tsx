import { getPublicOpportunityById } from "@/lib/seo/public-data";
import { compensationSummary } from "@/lib/talent/compensation";
import { OG_SIZE, renderShareCard } from "@/lib/og-card";

export const alt = "Startup role on AlloySphere";
export const size = OG_SIZE;
export const contentType = "image/png";
export const revalidate = 3600;

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const opp = await getPublicOpportunityById(id);
  if (!opp) {
    return renderShareCard({ kicker: "Hiring", title: "Startup roles on AlloySphere", subtitle: "Find roles matched to your skills." });
  }
  return renderShareCard({
    kicker: `${opp.startup_name} is hiring`,
    title: opp.title,
    subtitle: compensationSummary(opp).label,
    chips: [opp.commitment?.replace("_", " ") ?? "", opp.location, ...(opp.required_skills ?? []).slice(0, 2)],
  });
}
