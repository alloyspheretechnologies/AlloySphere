import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  createPageMetadata,
  NOINDEX_ROBOTS,
  SITE_NAME,
} from "@/lib/seo/config";
import {
  getPublicStartupBySlug,
  getPublicStartupDetails,
} from "@/lib/seo/public-data";
import {
  buildStartupOrganizationSchema,
  buildWebPageSchema,
} from "@/lib/seo/jsonld";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { JsonLd } from "@/components/seo/json-ld";
import { Breadcrumbs } from "@/components/seo/breadcrumbs";
import { StartupProfileClient } from "./startup-profile-client";
import { StartupAiPanel } from "@/components/ai/startup-ai-panel";

export const revalidate = 300;

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const startup = await getPublicStartupBySlug(slug);

  if (!startup) {
    return {
      title: "Startup Profile",
      robots: NOINDEX_ROBOTS,
    };
  }

  const stageLabel = startup.stage
    ? startup.stage.replace("_", " ").toUpperCase()
    : "Active";
  const industryLabel = startup.industry || "Startup";
  const title = `${startup.name} – ${industryLabel} (${stageLabel})`;
  const description =
    startup.description?.trim() ||
    `Explore ${startup.name}, a ${stageLabel} ${industryLabel} startup building on ${SITE_NAME}. View team, open opportunities, and startup journey updates.`;

  return createPageMetadata({
    title,
    description,
    path: `/startup/${startup.slug}`,
    images: startup.logo_url ? [startup.logo_url] : undefined,
    keywords: [
      startup.name,
      industryLabel,
      `${startup.name} startup`,
      `${startup.name} jobs`,
      "AlloySphere startup",
    ],
  });
}

export default async function StartupProfilePage({ params }: PageProps) {
  const { slug } = await params;
  const publicStartup = await getPublicStartupBySlug(slug);

  if (!publicStartup) {
    // Allow authenticated members/owners to view private/inactive startups via client fetch
    let hasUser = false;
    try {
      const supabase = await createSupabaseServerClient();
      const { data } = await supabase.auth.getUser();
      hasUser = Boolean(data.user);
    } catch {
      hasUser = false;
    }
    if (!hasUser) {
      notFound();
    }

    return (
      <div className="w-full max-w-[1200px] mx-auto animate-in fade-in pb-12">
        <Breadcrumbs
          items={[
            { name: "Home", path: "/" },
            { name: "Discover", path: "/discover" },
            { name: slug, path: `/startup/${slug}` },
          ]}
        />
        <StartupProfileClient
          slug={slug}
          initialStartup={null}
          initialOpportunities={[]}
          initialUpdates={[]}
          initialLikesCount={0}
          initialFollowersCount={0}
          initialRankScore={0}
        />
        <StartupAiPanel slug={slug} />
      </div>
    );
  }

  const details = await getPublicStartupDetails(publicStartup.id);

  return (
    <div className="w-full max-w-[1200px] mx-auto animate-in fade-in pb-12">
      <JsonLd data={buildStartupOrganizationSchema(publicStartup)} />
      <JsonLd
        data={buildWebPageSchema({
          title: `${publicStartup.name} – Startup Profile`,
          description:
            publicStartup.description ||
            `${publicStartup.name} on AlloySphere.`,
          path: `/startup/${publicStartup.slug}`,
        })}
      />

      <Breadcrumbs
        items={[
          { name: "Home", path: "/" },
          { name: "Discover", path: "/discover" },
          { name: "Startups", path: "/discover" },
          { name: publicStartup.name, path: `/startup/${publicStartup.slug}` },
        ]}
      />

      <StartupProfileClient
        slug={slug}
        initialStartup={publicStartup}
        initialOpportunities={details.opportunities}
        initialUpdates={details.updates}
        initialLikesCount={details.likesCount}
        initialFollowersCount={details.followersCount}
        initialRankScore={details.rankScore}
      />
      <StartupAiPanel slug={slug} />
    </div>
  );
}
