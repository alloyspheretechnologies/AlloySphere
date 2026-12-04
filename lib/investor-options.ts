/** Shared choices for investor preferences (onboarding and the preferences editor). */
export const INVESTOR_STAGES = [
  { value: "idea", label: "Idea" },
  { value: "mvp", label: "MVP" },
  { value: "seed", label: "Pre-Seed / Seed" },
  { value: "series_a", label: "Series A" },
  { value: "series_b", label: "Series B" },
  { value: "growth", label: "Growth / Late Stage" },
];

export const INVESTOR_INDUSTRIES = [
  "AI / Machine Learning", "SaaS", "Fintech", "HealthTech", "EdTech",
  "E-Commerce", "CleanTech", "Web3 / Blockchain", "Developer Tools",
  "Social / Community", "Marketplace", "Enterprise", "Gaming", "IoT",
];

export const INVESTOR_TICKET_SIZES = [
  { label: "$10K – $50K", min: 10000, max: 50000 },
  { label: "$50K – $250K", min: 50000, max: 250000 },
  { label: "$250K – $1M", min: 250000, max: 1000000 },
  { label: "$1M – $5M", min: 1000000, max: 5000000 },
  { label: "$5M+", min: 5000000, max: 50000000 },
];
