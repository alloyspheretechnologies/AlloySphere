import type { MetadataRoute } from "next";
import { buildCanonicalUrl } from "@/lib/seo/config";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/dashboard/",
          "/home/",
          "/admin/",
          "/messages/",
          "/workspace/",
          "/settings/",
          "/api/",
          "/login/",
          "/signup/",
          "/role-selection/",
          "/onboarding/",
          "/applications/",
          "/investments/",
          "/pitch-requests/",
          "/shortlist/",
          "/feed/",
          "/profile/",
          "/investor/",
          "/startup/create/",
          "/auth/",
          "/automation/",
        ],
      },
    ],
    sitemap: buildCanonicalUrl("/sitemap.xml"),
  };
}
