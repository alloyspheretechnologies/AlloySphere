import {
  SITE_URL,
  buildCanonicalUrl,
  createPageMetadata,
  getGoogleVerificationToken,
} from "@/lib/seo/config";
import {
  buildOrganizationSchema,
  buildWebSiteSchema,
  buildBreadcrumbSchema,
  buildStartupOrganizationSchema,
  buildJobPostingSchema,
  buildArticleSchema,
  buildFaqSchema,
  serializeJsonLd,
} from "@/lib/seo/jsonld";
import { INSIGHT_ARTICLES } from "@/lib/seo/insights-data";
import robots from "@/app/robots";

jest.mock("@/lib/seo/public-data", () => ({
  getStartupIdsWithUpdates: jest.fn().mockResolvedValue(["s-1"]),
  getPublicStartups: jest.fn().mockResolvedValue([
    {
      id: "s-1",
      name: "NovaGrid",
      slug: "novagrid",
      industry: "CleanTech",
      stage: "seed",
      description: "Distributed grid orchestration.",
      website: "https://novagrid.example.com",
      logo_url: null,
      cover_image: null,
      team_size: 6,
      visibility: "public",
      status: "active",
      created_at: "2026-01-10T00:00:00Z",
      updated_at: "2026-11-15T00:00:00Z",
    },
  ]),
  getPublicOpportunities: jest.fn().mockResolvedValue([
    {
      id: "opp-1",
      startup_id: "s-1",
      title: "Founding Systems Engineer",
      description: "Build core grid telemetry.",
      required_skills: ["Rust", "TypeScript"],
      commitment: "full_time",
      location: "Remote",
      experience_level: "Senior",
      equity_range: "0.5% - 1.5%",
      status: "open",
      created_at: "2026-11-01T00:00:00Z",
      updated_at: "2026-11-20T00:00:00Z",
      startup_name: "NovaGrid",
      startup_slug: "novagrid",
      startup_logo: null,
      startup_industry: "CleanTech",
      startup_stage: "seed",
    },
  ]),
  getPublicOptInTalents: jest.fn().mockResolvedValue([
    {
      id: "tal-1",
      name: "Maya Lin",
      username: "mayalin",
      bio: "Systems architect",
      headline: "Distributed Systems Engineer",
      avatar_url: null,
      location: "San Francisco",
      skills: ["Go", "Kubernetes"],
      portfolio_url: null,
      linkedin_url: null,
      github_url: null,
      role: "talent",
      updated_at: "2026-11-18T00:00:00Z",
    },
  ]),
}));

import sitemap from "@/app/sitemap";

describe("SEO Configuration & Canonical URLs", () => {
  it("normalizes canonical URLs consistently without trailing slashes or query params", () => {
    expect(buildCanonicalUrl("/")).toBe(`${SITE_URL}/`);
    expect(buildCanonicalUrl("/about/")).toBe(`${SITE_URL}/about`);
    expect(buildCanonicalUrl("/discover?q=ai&stage=seed")).toBe(
      `${SITE_URL}/discover`
    );
    expect(buildCanonicalUrl("startup/novagrid/#team")).toBe(
      `${SITE_URL}/startup/novagrid`
    );
  });

  it("reads Google verification token from environment without hardcoding", () => {
    const prev = process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION;
    delete process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION;
    delete process.env.GOOGLE_SITE_VERIFICATION;
    expect(getGoogleVerificationToken()).toBeUndefined();

    process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION = "test-token-123";
    expect(getGoogleVerificationToken()).toBe("test-token-123");
    if (prev) process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION = prev;
    else delete process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION;
  });

  it("generates complete metadata with Open Graph, Twitter, and canonical URL", () => {
    const meta = createPageMetadata({
      title: "About AlloySphere",
      description: "Collaborative startup operating system.",
      path: "/about",
    });

    expect(meta.alternates?.canonical).toBe(`${SITE_URL}/about`);
    expect(meta.openGraph?.title).toBe("About AlloySphere");
    expect(meta.openGraph?.url).toBe(`${SITE_URL}/about`);
    expect(meta.twitter?.title).toBe("About AlloySphere");
  });
});

describe("Robots.txt & Sitemap.xml Generation", () => {
  it("generates robots.txt blocking private routes and exposing sitemap URL", () => {
    const config = robots();
    const rule = Array.isArray(config.rules) ? config.rules[0] : config.rules;

    expect(rule.allow).toBe("/");
    expect(rule.disallow).toEqual(
      expect.arrayContaining([
        "/dashboard/",
        "/admin/",
        "/messages/",
        "/workspace/",
        "/settings/",
        "/api/",
        "/login/",
        "/signup/",
      ])
    );
    expect(config.sitemap).toBe(`${SITE_URL}/sitemap.xml`);
  });

  it("generates dynamic sitemap.xml with public routes and excludes private ones", async () => {
    const entries = await sitemap();
    const urls = entries.map((e) => e.url);

    expect(urls).toContain(`${SITE_URL}/`);
    expect(urls).toContain(`${SITE_URL}/about`);
    expect(urls).toContain(`${SITE_URL}/contact`);
    expect(urls).toContain(`${SITE_URL}/discover`);
    expect(urls).toContain(`${SITE_URL}/opportunities`);
    expect(urls).toContain(`${SITE_URL}/insights`);
    expect(urls).toContain(`${SITE_URL}/startup/novagrid`);
    expect(urls).toContain(`${SITE_URL}/startup/novagrid/journey`);
    expect(urls).toContain(`${SITE_URL}/opportunities/opp-1`);
    expect(urls).toContain(`${SITE_URL}/talent/tal-1`);

    for (const article of INSIGHT_ARTICLES) {
      expect(urls).toContain(`${SITE_URL}/insights/${article.slug}`);
    }

    const forbidden = ["/dashboard", "/admin", "/workspace", "/login", "/settings", "/messages", "/investor", "/home"];
    for (const bad of forbidden) {
      expect(urls.some((u) => u.includes(bad))).toBe(false);
    }
  });
});

describe("JSON-LD Structured Data", () => {
  it("builds valid schemas and escapes `<` to prevent XSS", () => {
    const org = buildOrganizationSchema();
    const site = buildWebSiteSchema();
    const crumbs = buildBreadcrumbSchema([
      { name: "Home", path: "/" },
      { name: "Discover", path: "/discover" },
    ]);
    const startup = buildStartupOrganizationSchema({
      name: "Nova<script>Grid",
      slug: "novagrid",
      description: "Clean energy grid",
      team_size: 6,
    });
    const job = buildJobPostingSchema({
      id: "opp-1",
      title: "Founding Engineer",
      description: "Build core platform.",
      commitment: "full_time",
      location: "Remote",
      startup_name: "NovaGrid",
      startup_slug: "novagrid",
    });
    const article = buildArticleSchema(INSIGHT_ARTICLES[0]);
    const faq = buildFaqSchema([{ question: "Q1?", answer: "A1." }]);

    expect(org["@type"]).toBe("Organization");
    expect(site["@type"]).toBe("WebSite");
    expect(crumbs["@type"]).toBe("BreadcrumbList");
    expect(job["@type"]).toBe("JobPosting");
    expect(job.jobLocationType).toBe("TELECOMMUTE");
    expect(article["@type"]).toBe("Article");
    expect(faq["@type"]).toBe("FAQPage");

    const serialized = serializeJsonLd(startup);
    expect(serialized).not.toContain("<script>");
    expect(serialized).toContain("\\u003cscript>");
  });
});
