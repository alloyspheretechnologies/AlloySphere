import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";

const isDev = process.env.NODE_ENV !== "production";

/**
 * Hosts the browser legitimately talks to. Keep this list tight: every entry
 * is a place scripts can send data to.
 * - Supabase: REST, Auth, Storage (https) and Realtime (wss)
 * - PostHog analytics, Sentry error reporting
 * - Google Fonts (Material Symbols stylesheet + font files)
 * - Google / Unsplash avatars and images
 * - Razorpay Checkout (script, its payment iframe and API calls)
 * When LiveKit is added, extend connect-src (wss://*.livekit.cloud,
 * https://*.livekit.cloud) here.
 */
const supabaseOrigin = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").origin;
  } catch {
    return "https://*.supabase.co";
  }
})();
const supabaseWs = supabaseOrigin.replace(/^https:/, "wss:");
const posthogHost = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_POSTHOG_HOST ?? "https://app.posthog.com").origin;
  } catch {
    return "https://app.posthog.com";
  }
})();

const contentSecurityPolicy = [
  "default-src 'self'",
  // Next.js App Router inlines bootstrap scripts; nonces would force every page to render dynamically.
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""} https://*.posthog.com https://checkout.razorpay.com`,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  `img-src 'self' data: blob: ${supabaseOrigin} https://*.supabase.co https://*.googleusercontent.com https://images.unsplash.com`,
  "font-src 'self' data: https://fonts.gstatic.com",
  `connect-src 'self' ${supabaseOrigin} ${supabaseWs} https://*.supabase.co wss://*.supabase.co ${posthogHost} https://*.posthog.com https://*.ingest.sentry.io https://*.ingest.us.sentry.io https://*.ingest.de.sentry.io https://api.razorpay.com https://lumberjack.razorpay.com${isDev ? " ws://localhost:* http://localhost:*" : ""}`,
  `media-src 'self' blob: ${supabaseOrigin}`,
  "worker-src 'self' blob:",
  "frame-src 'self' https://api.razorpay.com https://checkout.razorpay.com",
  "frame-ancestors 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "manifest-src 'self'",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

// Preview deployments are a second entry point to the app: keep them out of
// search results whatever page is opened. (Access itself is limited by Vercel
// Deployment Protection; see docs/security/RUNBOOK.md.)
const isPreview = process.env.VERCEL_ENV === "preview";

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Legacy fallback for browsers without CSP frame-ancestors support.
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=(), interest-cohort=()",
  },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
  { key: "X-DNS-Prefetch-Control", value: "on" },
  ...(isPreview ? [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] : []),
];

const nextConfig: NextConfig = {
  trailingSlash: false,
  poweredByHeader: false,
  turbopack: {
    root: process.cwd(),
  },

  // Image optimization: modern AVIF/WebP formats + Supabase, Google, and Unsplash remote patterns
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "uaadbvbguukcsseeyvbc.supabase.co",
        pathname: "/storage/v1/object/public/**",
      },
      {
        protocol: "https",
        hostname: "*.supabase.co",
        pathname: "/storage/v1/object/public/**",
      },
      {
        protocol: "https",
        hostname: "*.googleusercontent.com",
      },
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
    ],
  },

  // Never ship browser source maps publicly (Sentry uploads its own copy and deletes them).
  productionBrowserSourceMaps: false,

  // The built-in assistant was replaced by connecting your own AI.
  async redirects() {
    return [{ source: "/assistant", destination: "/automation", permanent: true }];
  },

  // Security & crawler control headers
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
      {
        source: "/api/:path*",
        headers: [
          {
            key: "X-Robots-Tag",
            value: "noindex, nofollow",
          },
          {
            key: "Cache-Control",
            value: "no-store",
          },
        ],
      },
    ];
  },
};

export default withSentryConfig(nextConfig, {
  org: "alloysphere",
  project: "alloysphere",
  silent: !process.env.CI,
  widenClientFileUpload: true,
  // Upload source maps to Sentry, then delete them from the build output so they are not publicly served.
  sourcemaps: {
    deleteSourcemapsAfterUpload: true,
  },
  webpack: {
    treeshake: {
      removeDebugLogging: true,
    },
    automaticVercelMonitors: true,
  },
});
