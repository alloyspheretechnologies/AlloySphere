import { OG_SIZE, renderShareCard } from "@/lib/og-card";

export const alt = "AlloySphere Investor-Ready Cohort 1";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function Image() {
  return renderShareCard({
    kicker: "Free for founders",
    title: "Investor-Ready Cohort 1",
    subtitle: "Four weekly sessions to get your profile, metrics and pitch ready, then an online demo day with invited investors.",
    chips: ["4 weeks", "Online", "Demo day", "Free"],
  });
}
