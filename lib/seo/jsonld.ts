import { COMPANY } from "@/lib/company";
import { SITE_NAME, SITE_URL, DEFAULT_DESCRIPTION, buildCanonicalUrl } from "./config";

/**
 * Safely serializes JSON-LD for inline <script type="application/ld+json">
 * by escaping `<` to `\u003c` to prevent script-tag XSS injection.
 */
export function serializeJsonLd(data: Record<string, unknown> | Record<string, unknown>[]): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

export function buildOrganizationSchema(): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${SITE_URL}/#organization`,
    name: SITE_NAME,
    url: `${SITE_URL}/`,
    logo: {
      "@type": "ImageObject",
      url: `${SITE_URL}/opengraph-image`,
    },
    description: DEFAULT_DESCRIPTION,
    contactPoint: [
      {
        "@type": "ContactPoint",
        contactType: "customer support",
        email: COMPANY.supportEmail,
        url: buildCanonicalUrl("/contact"),
        availableLanguage: ["English"],
      },
    ],
  };
}

export function buildWebSiteSchema(): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${SITE_URL}/#website`,
    name: SITE_NAME,
    url: `${SITE_URL}/`,
    description: DEFAULT_DESCRIPTION,
    publisher: {
      "@id": `${SITE_URL}/#organization`,
    },
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${SITE_URL}/discover?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };
}

export function buildWebPageSchema({
  title,
  description,
  path,
  type = "WebPage",
}: {
  title: string;
  description: string;
  path: string;
  type?: "WebPage" | "AboutPage" | "ContactPage" | "CollectionPage";
}): Record<string, unknown> {
  const url = buildCanonicalUrl(path);
  return {
    "@context": "https://schema.org",
    "@type": type,
    "@id": `${url}#webpage`,
    name: title,
    description,
    url,
    isPartOf: {
      "@id": `${SITE_URL}/#website`,
    },
    inLanguage: "en-US",
  };
}

export interface BreadcrumbItem {
  name: string;
  path: string;
}

export function buildBreadcrumbSchema(items: BreadcrumbItem[]): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: buildCanonicalUrl(item.path),
    })),
  };
}

export interface PublicStartupSchemaInput {
  name: string;
  slug: string;
  description?: string | null;
  website?: string | null;
  logo_url?: string | null;
  industry?: string | null;
  team_size?: number | null;
  founder_name?: string | null;
  cofounder_names?: string[] | null;
}

export function buildStartupOrganizationSchema(
  startup: PublicStartupSchemaInput
): Record<string, unknown> {
  const profileUrl = buildCanonicalUrl(`/startup/${startup.slug}`);
  const schema: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: startup.name,
    url: profileUrl,
    mainEntityOfPage: profileUrl,
  };

  if (startup.description) {
    schema.description = startup.description;
  }
  if (startup.logo_url) {
    schema.logo = startup.logo_url;
  }
  if (startup.website) {
    schema.sameAs = [startup.website];
  }
  if (startup.industry) {
    schema.knowsAbout = startup.industry;
  }
  const founders = [startup.founder_name, ...(startup.cofounder_names ?? [])].filter(Boolean);
  if (founders.length > 0) {
    schema.founder = founders.map((name) => ({ "@type": "Person", name }));
  }
  if (typeof startup.team_size === "number" && startup.team_size > 0) {
    schema.numberOfEmployees = {
      "@type": "QuantitativeValue",
      value: startup.team_size,
    };
  }

  return schema;
}

export interface PublicJobSchemaInput {
  id: string;
  title: string;
  description?: string | null;
  commitment?: string | null;
  location?: string | null;
  created_at?: string | null;
  required_skills?: string[] | null;
  startup_name: string;
  startup_slug: string;
  startup_logo?: string | null;
  salary_min?: number | null;
  salary_max?: number | null;
  salary_currency?: string | null;
  salary_period?: string | null;
}

const COMMITMENT_TO_EMPLOYMENT_TYPE: Record<string, string> = {
  full_time: "FULL_TIME",
  part_time: "PART_TIME",
  contract: "CONTRACTOR",
  internship: "INTERN",
  equity_only: "OTHER",
  cofounder: "OTHER",
};

export function buildJobPostingSchema(job: PublicJobSchemaInput): Record<string, unknown> {
  const url = buildCanonicalUrl(`/opportunities/${job.id}`);
  const isRemote = !job.location || /remote/i.test(job.location);

  const schema: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "JobPosting",
    title: job.title,
    description:
      job.description?.trim() ||
      `${job.title} role at ${job.startup_name} listed on AlloySphere.`,
    datePosted: (job.created_at || new Date().toISOString()).slice(0, 10),
    employmentType:
      COMMITMENT_TO_EMPLOYMENT_TYPE[job.commitment || "full_time"] || "FULL_TIME",
    hiringOrganization: {
      "@type": "Organization",
      name: job.startup_name,
      sameAs: buildCanonicalUrl(`/startup/${job.startup_slug}`),
      ...(job.startup_logo ? { logo: job.startup_logo } : {}),
    },
    url,
  };

  if (isRemote) {
    schema.jobLocationType = "TELECOMMUTE";
    // Google wants to know who may apply to a remote role. Say it only when the role does.
    if (/\bindia\b/i.test(job.location ?? "")) {
      schema.applicantLocationRequirements = { "@type": "Country", name: "India" };
    }
  } else if (job.location) {
    schema.jobLocation = {
      "@type": "Place",
      address: {
        "@type": "PostalAddress",
        addressLocality: job.location,
      },
    };
  }

  if (job.required_skills && job.required_skills.length > 0) {
    schema.skills = job.required_skills.join(", ");
  }

  if (job.salary_min != null || job.salary_max != null) {
    schema.baseSalary = {
      "@type": "MonetaryAmount",
      currency: job.salary_currency || "INR",
      value: {
        "@type": "QuantitativeValue",
        ...(job.salary_min != null ? { minValue: job.salary_min } : {}),
        ...(job.salary_max != null ? { maxValue: job.salary_max } : {}),
        unitText: job.salary_period === "month" ? "MONTH" : "YEAR",
      },
    };
  }

  return schema;
}

export interface ArticleSchemaInput {
  title: string;
  description: string;
  slug: string;
  publishedAt: string;
  updatedAt: string;
  authorName: string;
  category: string;
}

export function buildArticleSchema(article: ArticleSchemaInput): Record<string, unknown> {
  const url = buildCanonicalUrl(`/insights/${article.slug}`);
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: article.title,
    description: article.description,
    url,
    mainEntityOfPage: url,
    datePublished: article.publishedAt,
    dateModified: article.updatedAt,
    articleSection: article.category,
    author: {
      "@type": "Organization",
      name: article.authorName,
      url: `${SITE_URL}/about`,
    },
    publisher: {
      "@type": "Organization",
      name: SITE_NAME,
      url: `${SITE_URL}/`,
      logo: {
        "@type": "ImageObject",
        url: `${SITE_URL}/opengraph-image`,
      },
    },
    image: `${SITE_URL}/opengraph-image`,
  };
}

export function buildPersonSchema(person: {
  id: string;
  name: string;
  headline?: string | null;
  bio?: string | null;
  avatar_url?: string | null;
  skills?: string[] | null;
  linkedin_url?: string | null;
  github_url?: string | null;
  portfolio_url?: string | null;
}): Record<string, unknown> {
  const url = buildCanonicalUrl(`/talent/${person.id}`);
  const sameAs = [person.portfolio_url, person.linkedin_url, person.github_url].filter(
    (v): v is string => Boolean(v && v.startsWith("http"))
  );

  return {
    "@context": "https://schema.org",
    "@type": "Person",
    name: person.name,
    url,
    ...(person.headline ? { jobTitle: person.headline } : {}),
    ...(person.bio ? { description: person.bio } : {}),
    ...(person.avatar_url ? { image: person.avatar_url } : {}),
    ...(person.skills && person.skills.length > 0 ? { knowsAbout: person.skills } : {}),
    ...(sameAs.length > 0 ? { sameAs } : {}),
  };
}

export function buildFaqSchema(
  faqs: Array<{ question: string; answer: string }>
): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.answer,
      },
    })),
  };
}
