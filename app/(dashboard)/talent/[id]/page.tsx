import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { createPageMetadata, NOINDEX_ROBOTS } from "@/lib/seo/config";
import { getPublicTalentById } from "@/lib/seo/public-data";
import { buildPersonSchema } from "@/lib/seo/jsonld";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { JsonLd } from "@/components/seo/json-ld";
import { Breadcrumbs } from "@/components/seo/breadcrumbs";
import { TalentProfileClient } from "./talent-profile-client";

export const revalidate = 300;

interface TalentPageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({
  params,
}: TalentPageProps): Promise<Metadata> {
  const { id } = await params;
  const talent = await getPublicTalentById(id);

  // Only index talent profiles where the user explicitly opted into public visibility
  if (!talent) {
    return {
      title: "Talent Profile",
      robots: NOINDEX_ROBOTS,
    };
  }

  return createPageMetadata({
    title: `${talent.name} – ${talent.headline || "Builder & Talent"}`,
    description:
      talent.bio?.trim().slice(0, 160) ||
      `${talent.name} is a builder on AlloySphere${talent.skills?.length ? ` specializing in ${talent.skills.slice(0, 4).join(", ")}` : ""}.`,
    path: `/talent/${talent.id}`,
    type: "profile",
    images: talent.avatar_url ? [talent.avatar_url] : undefined,
  });
}

export default async function TalentProfilePage({ params }: TalentPageProps) {
  const { id } = await params;
  const publicTalent = await getPublicTalentById(id);

  if (!publicTalent) {
    // Fail-closed: unauthenticated visitors cannot access non-public talent profiles
    let hasUser = false;
    try {
      const supabase = await createSupabaseServerClient();
      const { data } = await supabase.auth.getUser();
      hasUser = Boolean(data.user);
    } catch {
      hasUser = false;
    }

    if (!hasUser) {
      redirect("/login");
    }

    return (
      <div className="w-full max-w-[800px] mx-auto animate-in fade-in pb-12">
        <Breadcrumbs
          items={[
            { name: "Home", path: "/" },
            { name: "Discover", path: "/discover" },
            { name: "Talent Profile", path: `/talent/${id}` },
          ]}
        />
        <TalentProfileClient id={id} initialProfile={null} />
      </div>
    );
  }

  return (
    <div className="w-full max-w-[800px] mx-auto animate-in fade-in pb-12">
      <JsonLd data={buildPersonSchema(publicTalent)} />

      <Breadcrumbs
        items={[
          { name: "Home", path: "/" },
          { name: "Discover", path: "/discover" },
          { name: publicTalent.name, path: `/talent/${publicTalent.id}` },
        ]}
      />

      <TalentProfileClient id={id} initialProfile={publicTalent} />
    </div>
  );
}
