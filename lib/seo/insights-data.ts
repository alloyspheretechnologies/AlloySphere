export interface InsightArticle {
  slug: string;
  title: string;
  description: string;
  category: string;
  readingTime: string;
  publishedAt: string;
  updatedAt: string;
  authorName: string;
  authorRole: string;
  keywords: string[];
  sections: Array<{
    heading: string;
    paragraphs: string[];
  }>;
  relatedLinks: Array<{
    label: string;
    href: string;
  }>;
}

export const INSIGHT_ARTICLES: InsightArticle[] = [
  {
    slug: "how-early-stage-startups-build-execution-first-teams",
    title: "How Early-Stage Startups Build Execution-First Founding Teams",
    description:
      "A practical framework for early-stage founders to define roles, align equity and milestones, and recruit high-ownership builders without agency overhead.",
    category: "Team Building",
    readingTime: "6 min read",
    publishedAt: "2026-10-12",
    updatedAt: "2026-11-18",
    authorName: "AlloySphere Editorial Team",
    authorRole: "Startup Operations Research",
    keywords: [
      "founding team recruitment",
      "early stage startup hiring",
      "startup talent matching",
      "equity compensation",
    ],
    sections: [
      {
        heading: "Start With Concrete Milestones Instead of Generic Job Titles",
        paragraphs: [
          "Early-stage startups rarely fail because they lacked an abstract title on an org chart. They stall when the first three to five builders do not share clarity on the next 90 days of shipping milestones.",
          "Before publishing an opportunity, define the exact product surface, engineering bottleneck, or customer workflow the incoming builder will own. Clear scope attracts builders who want real ownership and filters out mismatched applicants early.",
        ],
      },
      {
        heading: "Evaluate Proof of Execution Over Polished Resumes",
        paragraphs: [
          "Traditional resumes emphasize years at large organizations, which correlates poorly with 0-to-1 adaptability. Founders consistently get stronger signal by reviewing shipped products, technical writing, open-source contributions, and structured problem-solving.",
          "On AlloySphere, public startup pages link directly to active roles and startup journeys so candidates understand the stage, team size, and operational context before applying.",
        ],
      },
      {
        heading: "Pair Transparent Equity Ranges With Clear Cadence",
        paragraphs: [
          "Ambiguity around commitment type—full-time, part-time, contract, or co-founder—creates unnecessary drop-off during interviews. Publishing realistic equity ranges and commitment expectations upfront speeds up alignment and builds trust from day one.",
        ],
      },
    ],
    relatedLinks: [
      { label: "Explore Open Startup Opportunities", href: "/opportunities" },
      { label: "Discover Active Startups", href: "/discover" },
    ],
  },
  {
    slug: "transparent-milestone-tracking-for-seed-investors",
    title: "Why Execution Telemetry Matters More Than Pitch Decks at Pre-Seed",
    description:
      "How transparent startup journeys, product updates, and verifiable shipping velocity help early-stage founders earn conviction from seed investors.",
    category: "Fundraising & Strategy",
    readingTime: "5 min read",
    publishedAt: "2026-10-28",
    updatedAt: "2026-11-20",
    authorName: "AlloySphere Editorial Team",
    authorRole: "Ecosystem Insights",
    keywords: [
      "pre-seed fundraising",
      "startup milestone tracking",
      "investor readiness",
      "startup journey",
    ],
    sections: [
      {
        heading: "Pitch Decks Capture a Snapshot; Journeys Show Trajectory",
        paragraphs: [
          "A static slide deck tells an investor what a team believes today. A chronological log of product launches, roadmap milestones, and team growth demonstrates how fast a founding team learns and executes over time.",
          "Founders who document meaningful progress publicly build compounding credibility long before they open a formal fundraising round.",
        ],
      },
      {
        heading: "Keeping Sensitive Data Rooms Separate From Public Discovery",
        paragraphs: [
          "Transparency does not mean exposing confidential cap tables, private investor discussions, or internal documents. High-trust platforms separate public discovery profiles—name, industry, stage, mission, and public updates—from permissioned workspace data rooms.",
          "This dual model lets startups stay discoverable to talent and aligned partners while preserving strict access controls over private operational records.",
        ],
      },
    ],
    relatedLinks: [
      { label: "Browse Public Startups", href: "/discover" },
      { label: "About AlloySphere Architecture", href: "/about" },
    ],
  },
  {
    slug: "evaluating-startup-roles-as-an-early-builder",
    title: "Evaluating Early-Stage Startup Opportunities: A Checklist for Builders",
    description:
      "Key questions engineers, designers, and operators should ask when assessing startup stage, product traction, equity structure, and founder alignment.",
    category: "Career & Talent",
    readingTime: "5 min read",
    publishedAt: "2026-11-05",
    updatedAt: "2026-11-24",
    authorName: "AlloySphere Editorial Team",
    authorRole: "Talent & Builder Network",
    keywords: [
      "startup career guide",
      "evaluating startup equity",
      "joining early stage startup",
      "startup opportunities",
    ],
    sections: [
      {
        heading: "Understand Stage Risk and Operational Maturity",
        paragraphs: [
          "Joining an idea-stage venture is fundamentally different from joining a Series A team. At the idea or MVP stage, your daily work shapes product-market fit directly; at growth stages, systems and repeatability become the primary challenge.",
          "Reviewing a startup's public profile and recent journey updates gives you grounded context on where the company sits today.",
        ],
      },
      {
        heading: "Assess Skill Fit and Cross-Functional Ownership",
        paragraphs: [
          "Look closely at required skills alongside team size. Smaller teams reward T-shaped builders who combine deep craft in one domain—such as full-stack engineering or product design—with willingness to collaborate across user research and launches.",
        ],
      },
    ],
    relatedLinks: [
      { label: "View Open Roles", href: "/opportunities" },
      { label: "Contact Our Team", href: "/contact" },
    ],
  },
];

export function getInsightBySlug(slug: string): InsightArticle | undefined {
  return INSIGHT_ARTICLES.find((article) => article.slug === slug);
}
