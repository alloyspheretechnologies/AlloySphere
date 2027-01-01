import "server-only";
import { cache } from "react";
import { unstable_cache } from "next/cache";
import { createClient } from "@supabase/supabase-js";
import { mergeBadgeRows, type StartupBadges } from "@/lib/trust/badges";

export interface PublicStartup {
  id: string;
  name: string;
  slug: string;
  founder_name: string | null;
  cofounder_names: string[];
  industry: string | null;
  stage: string | null;
  description: string | null;
  website: string | null;
  logo_url: string | null;
  cover_image: string | null;
  team_size: number;
  visibility: string;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface PublicStartupUpdate {
  id: string;
  startup_id: string;
  title: string;
  content: string | null;
  update_type: string;
  created_at: string;
}

export interface PublicStartupMember {
  id: string;
  role: string;
  joined_at: string;
  profile: {
    id: string;
    name: string;
    headline: string | null;
    avatar_url: string | null;
    role: string;
    is_public?: boolean;
  } | null;
}

const OPPORTUNITY_COLUMNS =
  "id, startup_id, title, description, required_skills, commitment, location, experience_level, equity_range, status, created_at, updated_at";
// Pay columns arrive with migration 00041. Until it runs, PostgREST rejects
// them, so each query retries without them instead of failing the page.
const OPPORTUNITY_PAY_COLUMNS = "salary_min, salary_max, salary_currency, salary_period";

function isMissingColumnError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return error.code === "42703" || error.code === "PGRST204" || /column .* does not exist/i.test(error.message ?? "");
}

async function withPayFallback<T extends { error: { code?: string; message?: string } | null }>(
  run: (columns: string) => PromiseLike<T>
): Promise<T> {
  // pay_unpaid arrives with migration 00042; try newest first.
  const newest = await run(`${OPPORTUNITY_COLUMNS}, ${OPPORTUNITY_PAY_COLUMNS}, pay_unpaid`);
  if (!newest.error || !isMissingColumnError(newest.error)) return newest;
  const first = await run(`${OPPORTUNITY_COLUMNS}, ${OPPORTUNITY_PAY_COLUMNS}`);
  if (first.error && isMissingColumnError(first.error)) return run(OPPORTUNITY_COLUMNS);
  return first;
}

type StartupJoin = { name: string; slug: string; logo_url: string | null; industry: string | null; stage: string | null };
type OpportunityRow = Omit<PublicOpportunity, "startup_name" | "startup_slug" | "startup_logo" | "startup_industry" | "startup_stage"> & {
  startup?: StartupJoin | StartupJoin[] | null;
};

function payFields(row: Record<string, unknown>) {
  return {
    salary_min: (row.salary_min as number | null | undefined) ?? null,
    salary_max: (row.salary_max as number | null | undefined) ?? null,
    salary_currency: (row.salary_currency as string | null | undefined) ?? null,
    salary_period: (row.salary_period as string | null | undefined) ?? null,
    pay_unpaid: row.pay_unpaid === true,
  };
}

export interface PublicOpportunity {
  id: string;
  startup_id: string;
  title: string;
  description: string | null;
  required_skills: string[];
  commitment: string;
  location: string;
  experience_level: string | null;
  equity_range: string | null;
  salary_min?: number | null;
  salary_max?: number | null;
  salary_currency?: string | null;
  salary_period?: string | null;
  pay_unpaid?: boolean;
  status: string;
  created_at: string;
  updated_at: string;
  startup_name: string;
  startup_slug: string;
  startup_logo: string | null;
  startup_industry: string | null;
  startup_stage: string | null;
}

export interface PublicTalentProfile {
  id: string;
  name: string;
  username: string | null;
  bio: string | null;
  headline: string | null;
  avatar_url: string | null;
  location: string | null;
  skills: string[];
  portfolio_url: string | null;
  linkedin_url: string | null;
  github_url: string | null;
  role: string;
  updated_at: string;
}

/**
 * Cookie-free Supabase client for public SEO pages and sitemap generation.
 * Uses explicit public filters and strict column projections so private data
 * is never queried or exposed. Falls back gracefully if env vars are absent.
 */
function getPublicReadClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  const key = serviceKey || anonKey;

  if (!url || !key) {
    return null;
  }

  return createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

const PUBLIC_STARTUP_COLUMNS =
  "id, name, slug, founder_name, cofounder_names, industry, stage, description, website, logo_url, cover_image, team_size, visibility, status, created_at, updated_at";

const loadPublicStartups = (
  async (limit = 50): Promise<PublicStartup[]> => {
    const supabase = getPublicReadClient();
    if (!supabase) return [];

    const { data, error } = await supabase
      .from("startups")
      .select(PUBLIC_STARTUP_COLUMNS)
      .eq("visibility", "public")
      .eq("status", "active")
      .order("created_at", { ascending: false })
      .limit(limit);

    if (error) throw new Error(`Public data query failed: ${error.message}`);
    if (!data) return [];
    return data as PublicStartup[];
  }
);

const loadPublicStartupBySlug = (
  async (slug: string): Promise<PublicStartup | null> => {
    const supabase = getPublicReadClient();
    if (!supabase || !slug) return null;

    const { data, error } = await supabase
      .from("startups")
      .select(PUBLIC_STARTUP_COLUMNS)
      .eq("slug", slug)
      .eq("visibility", "public")
      .eq("status", "active")
      .maybeSingle();

    if (error) throw new Error(`Public data query failed: ${error.message}`);
    if (!data) return null;
    return data as PublicStartup;
  }
);

const loadPublicStartupDetails = (async (startupId: string) => {
  const supabase = getPublicReadClient();
  if (!supabase) {
    return {
      opportunities: [] as PublicOpportunity[],
      updates: [] as PublicStartupUpdate[],
      members: [] as PublicStartupMember[],
      likesCount: 0,
      followersCount: 0,
      rankScore: 0,
    };
  }

  const [oppsRes, updatesRes, likesRes, followersRes, rankRes] =
    await Promise.all([
      withPayFallback((columns) =>
        supabase
          .from("opportunities")
          .select(columns)
          .eq("startup_id", startupId)
          .eq("status", "open")
          .order("created_at", { ascending: false })
      ),
      supabase
        .from("startup_updates")
        .select("id, startup_id, title, content, update_type, created_at")
        .eq("startup_id", startupId)
        .order("created_at", { ascending: false })
        .limit(20),
      supabase
        .from("startup_likes")
        .select("id", { count: "exact", head: true })
        .eq("startup_id", startupId),
      supabase
        .from("startup_followers")
        .select("id", { count: "exact", head: true })
        .eq("startup_id", startupId),
      supabase
        .from("startup_rankings")
        .select("score")
        .eq("startup_id", startupId)
        .maybeSingle(),
    ]);

  const failed = [oppsRes, updatesRes, likesRes, followersRes, rankRes].find((r) => r.error);
  if (failed?.error) throw new Error(`Public data query failed: ${failed.error.message}`);

  return {
    opportunities: (oppsRes.data ?? []) as unknown as PublicOpportunity[],
    updates: (updatesRes.data ?? []) as PublicStartupUpdate[],
    members: [] as PublicStartupMember[],
    likesCount: likesRes.count ?? 0,
    followersCount: followersRes.count ?? 0,
    rankScore: Number(rankRes.data?.score ?? 0),
  };
});

const loadPublicOpportunities = (
  async (limit = 100): Promise<PublicOpportunity[]> => {
    const supabase = getPublicReadClient();
    if (!supabase) return [];

    const { data, error } = await withPayFallback((columns) =>
      supabase
        .from("opportunities")
        .select(`${columns}, startup:startups!inner(name, slug, logo_url, industry, stage, visibility, status)`)
        .eq("status", "open")
        .eq("startup.visibility", "public")
        .eq("startup.status", "active")
        .order("created_at", { ascending: false })
        .limit(limit)
    );

    if (error) throw new Error(`Public data query failed: ${error.message}`);
    if (!data) return [];

    return (data as unknown as OpportunityRow[]).map((row) => {
      const s = Array.isArray(row.startup) ? row.startup[0] : row.startup;
      return {
        id: row.id,
        startup_id: row.startup_id,
        title: row.title,
        description: row.description,
        required_skills: row.required_skills ?? [],
        commitment: row.commitment,
        location: row.location ?? "Remote",
        experience_level: row.experience_level,
        equity_range: row.equity_range,
        ...payFields(row as unknown as Record<string, unknown>),
        status: row.status,
        created_at: row.created_at,
        updated_at: row.updated_at,
        startup_name: s?.name ?? "Startup",
        startup_slug: s?.slug ?? "",
        startup_logo: s?.logo_url ?? null,
        startup_industry: s?.industry ?? null,
        startup_stage: s?.stage ?? null,
      };
    });
  }
);

const loadPublicOpportunityById = (
  async (id: string): Promise<PublicOpportunity | null> => {
    const supabase = getPublicReadClient();
    if (!supabase || !id) return null;

    const { data, error } = await withPayFallback((columns) =>
      supabase
        .from("opportunities")
        .select(`${columns}, startup:startups!inner(name, slug, logo_url, industry, stage, visibility, status)`)
        .eq("id", id)
        .eq("status", "open")
        .eq("startup.visibility", "public")
        .eq("startup.status", "active")
        .maybeSingle()
    );

    if (error) throw new Error(`Public data query failed: ${error.message}`);
    if (!data) return null;
    const row = data as unknown as OpportunityRow;
    const s = Array.isArray(row.startup) ? row.startup[0] : row.startup;
    return {
      id: row.id,
      startup_id: row.startup_id,
      title: row.title,
      description: row.description,
      required_skills: row.required_skills ?? [],
      commitment: row.commitment,
      location: row.location ?? "Remote",
      experience_level: row.experience_level,
      equity_range: row.equity_range,
      ...payFields(row as unknown as Record<string, unknown>),
      status: row.status,
      created_at: row.created_at,
      updated_at: row.updated_at,
      startup_name: s?.name ?? "Startup",
      startup_slug: s?.slug ?? "",
      startup_logo: s?.logo_url ?? null,
      startup_industry: s?.industry ?? null,
      startup_stage: s?.stage ?? null,
    };
  }
);

/**
 * Fetches publicly opted-in talent profiles ONLY.
 * Fail-closed: if `is_public` column is not present or not explicitly true, returns empty.
 */
const loadPublicOptInTalents = (
  async (limit = 200): Promise<PublicTalentProfile[]> => {
    const supabase = getPublicReadClient();
    if (!supabase) return [];

    const { data, error } = await supabase
      .from("profiles")
      .select(
        "id, name, username, bio, headline, avatar_url, location, skills, portfolio_url, linkedin_url, github_url, role, updated_at"
      )
      .eq("role", "talent")
      .eq("onboarding_complete", true)
      .eq("is_public", true)
      .order("updated_at", { ascending: false })
      .limit(limit);

    if (error) throw new Error(`Public data query failed: ${error.message}`);
    if (!data) return [];
    return data as PublicTalentProfile[];
  }
);

const loadPublicTalentById = (
  async (id: string): Promise<PublicTalentProfile | null> => {
    const supabase = getPublicReadClient();
    if (!supabase || !id) return null;

    const { data, error } = await supabase
      .from("profiles")
      .select(
        "id, name, username, bio, headline, avatar_url, location, skills, portfolio_url, linkedin_url, github_url, role, updated_at"
      )
      .eq("id", id)
      .eq("role", "talent")
      .eq("onboarding_complete", true)
      .eq("is_public", true)
      .maybeSingle();

    if (error) throw new Error(`Public data query failed: ${error.message}`);
    if (!data) return null;
    return data as PublicTalentProfile;
  }
);

// ---------------------------------------------------------------------------
// Shared cache
//
// Public pages under the (dashboard) layout read the session cookie, so Next
// renders them on every request and their `revalidate` setting never caches
// anything. Caching the data itself means a burst of visitors to a startup or
// job page costs at most one set of database queries every 5 minutes.
// Failed queries throw inside the cached function, so an error is never cached:
// the visitor gets the fallback and the next request tries the database again.
// ---------------------------------------------------------------------------

const PUBLIC_DATA_TTL_SECONDS = 300;

const EMPTY_STARTUP_DETAILS = {
  opportunities: [] as PublicOpportunity[],
  updates: [] as PublicStartupUpdate[],
  members: [] as PublicStartupMember[],
  likesCount: 0,
  followersCount: 0,
  rankScore: 0,
};

function sharedCache<A extends unknown[], R>(
  key: string,
  fallback: R,
  load: (...args: A) => Promise<R>
): (...args: A) => Promise<R> {
  const cached = unstable_cache(load, ["public-data", key], {
    revalidate: PUBLIC_DATA_TTL_SECONDS,
    tags: ["public-data"],
  });
  return async (...args: A) => {
    try {
      return await cached(...args);
    } catch (error) {
      console.error(`[public-data] ${key} failed`, error);
      return fallback;
    }
  };
}

export const getPublicStartups = cache(sharedCache("public-startups", [] as PublicStartup[], loadPublicStartups));
export const getPublicStartupBySlug = cache(sharedCache("public-startup-by-slug", null, loadPublicStartupBySlug));
export const getPublicStartupDetails = cache(sharedCache("public-startup-details", EMPTY_STARTUP_DETAILS, loadPublicStartupDetails));
export const getPublicOpportunities = cache(sharedCache("public-opportunities", [] as PublicOpportunity[], loadPublicOpportunities));
export const getPublicOpportunityById = cache(sharedCache("public-opportunity-by-id", null, loadPublicOpportunityById));
async function loadStartupIdsWithUpdates(): Promise<string[]> {
  const supabase = getPublicReadClient();
  if (!supabase) return [];
  const { data, error } = await supabase.from("startup_updates").select("startup_id").order("created_at", { ascending: false }).limit(1000);
  if (error) throw error;
  return [...new Set((data ?? []).map((row: { startup_id: string }) => row.startup_id))];
}
export const getStartupIdsWithUpdates = cache(sharedCache("startup-ids-with-updates", [] as string[], loadStartupIdsWithUpdates));
export const getPublicOptInTalents = cache(sharedCache("public-opt-in-talents", [], loadPublicOptInTalents));
export const getPublicTalentById = cache(sharedCache("public-talent-by-id", null, loadPublicTalentById));

// ---------------------------------------------------------------------------
// Cohorts, badges and reply speed (migration 20261207000042)
// ---------------------------------------------------------------------------

export interface PublicCohort {
  id: string;
  slug: string;
  name: string;
  summary: string | null;
  seats: number | null;
  applications_open: boolean;
  apply_by: string | null;
  starts_on: string | null;
  demo_day_at: string | null;
  demo_day_url: string | null;
}

export interface PublicCohortOverview {
  cohort: PublicCohort | null;
  stats: { applied: number; accepted: number; investors_attending: number };
  lineup: { startup_id: string; name: string; slug: string; industry: string | null; stage: string | null; description: string | null }[];
}

export type { StartupBadges };

const EMPTY_COHORT: PublicCohortOverview = {
  cohort: null,
  stats: { applied: 0, accepted: 0, investors_attending: 0 },
  lineup: [],
};

const loadCohortOverview = async (slug: string): Promise<PublicCohortOverview> => {
  const supabase = getPublicReadClient();
  if (!supabase || !slug) return EMPTY_COHORT;
  const { data: cohort, error } = await supabase
    .from("cohorts")
    .select("id, slug, name, summary, seats, applications_open, apply_by, starts_on, demo_day_at, demo_day_url")
    .eq("slug", slug)
    .maybeSingle();
  if (error) throw new Error(`Cohort query failed: ${error.message}`);
  if (!cohort) return EMPTY_COHORT;
  const [{ data: stats }, { data: lineup }] = await Promise.all([
    supabase.rpc("cohort_public_stats", { p_slug: slug }),
    supabase.rpc("cohort_lineup", { p_slug: slug }),
  ]);
  const s = (Array.isArray(stats) ? stats[0] : stats) as PublicCohortOverview["stats"] | undefined;
  return {
    cohort: cohort as PublicCohort,
    stats: s ?? EMPTY_COHORT.stats,
    lineup: (lineup as PublicCohortOverview["lineup"]) ?? [],
  };
};

/** Badges keyed by startup id. Missing ids simply have no badges. */
export async function getStartupBadges(ids: string[]): Promise<Record<string, StartupBadges>> {
  const supabase = getPublicReadClient();
  const unique = Array.from(new Set(ids.filter(Boolean))).slice(0, 100);
  if (!supabase || unique.length === 0) return {};
  try {
    const [{ data: badges }, { data: replies }] = await Promise.all([
      supabase.rpc("startup_badges", { p_startup_ids: unique }),
      supabase.rpc("startup_reply_stats", { p_startup_ids: unique }),
    ]);
    const out = mergeBadgeRows(badges as any[], replies as any[]);
    return out;
  } catch (error) {
    // Before migration 00042 these functions don't exist: no badges, no error page.
    console.error("[public-data] startup badges failed", error);
    return {};
  }
}

export const getCohortOverview = cache(sharedCache("cohort-overview", EMPTY_COHORT, loadCohortOverview));
