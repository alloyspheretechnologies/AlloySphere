import type { Metadata } from "next";

// NEXT_PUBLIC_SITE_URL first, as in lib/services/email.service.ts: shared links,
// the sitemap and emails must all point at the same address.
const RAW_SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
  process.env.NEXT_PUBLIC_APP_URL?.trim() ||
  "https://alloysphere.online";

/**
 * Normalized production base URL without trailing slash.
 */
export const SITE_URL = RAW_SITE_URL.replace(/\/+$/, "");

export const SITE_NAME = process.env.NEXT_PUBLIC_SITE_NAME?.trim() || "AlloySphere";

export const DEFAULT_TITLE =
  "AlloySphere – Discover Startups, Find Talent & Connect with Investors";

export const DEFAULT_DESCRIPTION =
  "AlloySphere connects startup founders, talented professionals, and investors through one collaborative ecosystem. Discover startups, explore opportunities, build teams, and accelerate innovation.";

export const DEFAULT_KEYWORDS = [
  "AlloySphere",
  "startup ecosystem",
  "discover startups",
  "startup jobs",
  "startup talent",
  "venture investors",
  "co-founder matching",
  "startup collaboration",
  "early stage startups",
  "startup operating system",
];

/**
 * Returns the Google Search Console verification token from environment variables.
 * Never hardcodes tokens in source control.
 */
export function getGoogleVerificationToken(): string | undefined {
  const token =
    process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION?.trim() ||
    process.env.GOOGLE_SITE_VERIFICATION?.trim();
  return token && token.length > 0 ? token : undefined;
}

/**
 * Builds an absolute canonical URL with consistent trailing-slash normalization
 * and without query parameters or fragments to prevent duplicate URL indexing.
 */
export function buildCanonicalUrl(path = "/"): string {
  const cleanPath = path.split(/[?#]/)[0].trim();
  if (!cleanPath || cleanPath === "/") {
    return `${SITE_URL}/`;
  }
  const normalized = cleanPath.startsWith("/") ? cleanPath : `/${cleanPath}`;
  return `${SITE_URL}${normalized.replace(/\/+$/, "")}`;
}

/**
 * Standard noindex robots directive for authenticated, private, and utility routes.
 */
export const NOINDEX_ROBOTS: NonNullable<Metadata["robots"]> = {
  index: false,
  follow: false,
  nocache: true,
  googleBot: {
    index: false,
    follow: false,
    noimageindex: true,
  },
};

export interface PageMetadataInput {
  title: string;
  description: string;
  path: string;
  keywords?: string[];
  images?: string[];
  type?: "website" | "article" | "profile";
  noIndex?: boolean;
  publishedTime?: string;
  modifiedTime?: string;
  authors?: string[];
}

/**
 * Creates consistent Next.js Metadata for public or private pages with
 * absolute canonical URLs, Open Graph, and Twitter/X card metadata.
 */
export function createPageMetadata({
  title,
  description,
  path,
  keywords,
  images,
  type = "website",
  noIndex = false,
  publishedTime,
  modifiedTime,
  authors,
}: PageMetadataInput): Metadata {
  const canonical = buildCanonicalUrl(path);
  const ogImages =
    images && images.length > 0
      ? images.map((url) => ({
          url: url.startsWith("http") ? url : `${SITE_URL}${url.startsWith("/") ? "" : "/"}${url}`,
          width: 1200,
          height: 630,
          alt: title,
        }))
      : [
          {
            url: `${SITE_URL}/opengraph-image`,
            width: 1200,
            height: 630,
            alt: title,
          },
        ];

  return {
    title,
    description,
    keywords: keywords ?? DEFAULT_KEYWORDS,
    alternates: {
      canonical,
    },
    robots: noIndex
      ? NOINDEX_ROBOTS
      : {
          index: true,
          follow: true,
          googleBot: {
            index: true,
            follow: true,
            "max-video-preview": -1,
            "max-image-preview": "large",
            "max-snippet": -1,
          },
        },
    openGraph: {
      title,
      description,
      url: canonical,
      siteName: SITE_NAME,
      type,
      locale: "en_US",
      images: ogImages,
      ...(type === "article" && publishedTime ? { publishedTime } : {}),
      ...(type === "article" && modifiedTime ? { modifiedTime } : {}),
      ...(type === "article" && authors ? { authors } : {}),
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: ogImages.map((img) => img.url),
    },
  };
}
