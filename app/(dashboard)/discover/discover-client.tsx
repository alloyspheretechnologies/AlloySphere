"use client";

import { stageName } from "@/lib/stage";
import { Icon } from "@/components/ui/icon";
import { Art } from "@/components/alloy/art";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { OptimizedImage } from "@/components/shared/optimized-image";
import { startupService } from "@/lib/services/startup.service";
import { profileService } from "@/lib/services/profile.service";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { toast } from "@/components/shared/toast";
import { StartupBadgeRow } from "@/components/trust/startup-badges";
import { useStartupBadges } from "@/lib/trust/use-startup-badges";
import type { PublicStartup } from "@/lib/seo/public-data";
import { fundraisingService } from "@/lib/services/fundraising.service";
import { INVESTOR_INDUSTRIES } from "@/lib/investor-options";
import {
  ASK_BUCKETS,
  TRACTION_LEVELS,
  formatMoney,
  keyMetrics,
  labelFor,
  matchesAskBucket,
  matchesTraction,
  ROUND_TYPES,
  type StartupFundraising,
} from "@/lib/fundraising";

const STAGES = ["all", "idea", "mvp", "seed", "series_a", "series_b", "growth"];

const selectCls =
  "bg-surface-container-high border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:border-white/40 focus:outline-none appearance-none";

function sameSector(a: string | null | undefined, b: string) {
  if (!a) return false;
  const x = a.toLowerCase();
  const y = b.toLowerCase();
  return x === y || x.includes(y) || y.includes(x);
}

interface DiscoverClientProps {
  initialStartups: PublicStartup[];
  initialQuery?: string;
  /** The weekly email links here with the investor's own sectors and stages switched on. */
  initialThesisOnly?: boolean;
}

const stageLabel = stageName;

export function DiscoverClient({
  initialStartups,
  initialQuery = "",
  initialThesisOnly = false,
}: DiscoverClientProps) {
  const [startups, setStartups] = useState<any[]>(initialStartups);
  const badges = useStartupBadges(startups.map((s: any) => s.id));
  const [search, setSearch] = useState(initialQuery);
  const [debouncedSearch, setDebouncedSearch] = useState(initialQuery);
  const [filterStage, setFilterStage] = useState("all");
  const [loading, setLoading] = useState(initialStartups.length === 0);
  const [profile, setProfile] = useState<any>(null);
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [followedIds, setFollowedIds] = useState<Set<string>>(new Set());
  const [fundraising, setFundraising] = useState<Map<string, StartupFundraising>>(new Map());
  const [thesis, setThesis] = useState<{ industries: string[]; stages: string[] } | null>(null);
  const [sector, setSector] = useState("all");
  const [raisingOnly, setRaisingOnly] = useState(false);
  const [askBucket, setAskBucket] = useState("any");
  const [traction, setTraction] = useState("any");
  const [savedOnly, setSavedOnly] = useState(false);
  const [thesisOnly, setThesisOnly] = useState(initialThesisOnly);
  const [sort, setSort] = useState<"newest" | "raising">("newest");

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(timer);
  }, [search]);

  const loadUserAndRefresh = async () => {
    try {
      const [startupsRes, profileRes] = await Promise.all([
        startupService.listStartups({ pageSize: 100 }),
        profileService.getCurrentProfile(),
      ]);

      const list = startupsRes.data && startupsRes.data.length > 0 ? startupsRes.data : startups;
      if (startupsRes.data && startupsRes.data.length > 0) {
        setStartups(startupsRes.data);
      }
      setProfile(profileRes.data);

      if (profileRes.data) {
        const { data: fr } = await fundraisingService.getMany(list.map((x: any) => x.id));
        setFundraising(fr);
        if (profileRes.data.role === "investor") {
          const { data: ip } = await getSupabaseBrowserClient()
            .from("investor_profiles")
            .select("preferred_industries, preferred_stages")
            .eq("user_id", profileRes.data.id)
            .maybeSingle();
          if (ip && ((ip.preferred_industries?.length ?? 0) > 0 || (ip.preferred_stages?.length ?? 0) > 0)) {
            setThesis({ industries: ip.preferred_industries ?? [], stages: ip.preferred_stages ?? [] });
          }
        }
      }

      if (profileRes.data) {
        const supabase = getSupabaseBrowserClient();
        const { data: saved } = await supabase
          .from("saved_startups")
          .select("startup_id")
          .eq("user_id", profileRes.data.id);
        if (saved) setSavedIds(new Set(saved.map((s: any) => s.startup_id)));
        const { data: followed } = await supabase.from("startup_followers").select("startup_id").eq("user_id", profileRes.data.id);
        if (followed) setFollowedIds(new Set(followed.map((s: any) => s.startup_id)));
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUserAndRefresh();
  }, []);

  const handleSave = async (startupId: string) => {
    if (!profile) {
      window.location.assign("/login");
      return;
    }
    const supabase = getSupabaseBrowserClient();
    if (savedIds.has(startupId)) {
      const { error } = await supabase
        .from("saved_startups")
        .delete()
        .eq("user_id", profile.id)
        .eq("startup_id", startupId);
      if (error) {
        toast.error("Failed to remove saved startup.");
        return;
      }
      setSavedIds((prev) => {
        const n = new Set(prev);
        n.delete(startupId);
        return n;
      });
      toast.info("Removed from saved startups.");
    } else {
      const { error } = await supabase
        .from("saved_startups")
        .insert({ user_id: profile.id, startup_id: startupId });
      if (error) {
        toast.error("Failed to save startup.");
        return;
      }
      setSavedIds((prev) => new Set(prev).add(startupId));
      toast.success("Startup saved.");
    }
  };

  const handleFollow = async (startupId: string) => {
    if (!profile) {
      window.location.assign("/login");
      return;
    }
    if (followedIds.has(startupId)) {
      const { error } = await startupService.unfollowStartup(startupId, profile.id);
      if (error) {
        toast.error("Unable to unfollow right now.");
        return;
      }
      setFollowedIds((prev) => new Set([...prev].filter((id) => id !== startupId)));
      toast.info("You no longer follow this startup.");
      return;
    }
    const { error } = await startupService.followStartup(startupId, profile.id);
    if (error && !("code" in error && error.code === "23505")) {
      toast.error("code" in error ? "Unable to follow startup right now." : error.message);
    } else {
      setFollowedIds((prev) => new Set(prev).add(startupId));
      toast.success("Following startup.");
    }
  };

  const sectors = useMemo(() => {
    const set = new Set<string>(INVESTOR_INDUSTRIES);
    startups.forEach((s) => s.industry && set.add(s.industry));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [startups]);

  const filtered = useMemo(() => {
    const q = debouncedSearch.toLowerCase();
    const list = startups.filter((s) => {
      const f = fundraising.get(s.id);
      const matchesSearch =
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.industry?.toLowerCase().includes(q) ||
        s.description?.toLowerCase().includes(q) ||
        f?.one_liner?.toLowerCase().includes(q);
      if (!matchesSearch) return false;
      if (filterStage !== "all" && s.stage !== filterStage) return false;
      if (sector !== "all" && !sameSector(s.industry, sector)) return false;
      if (raisingOnly && !f?.is_raising) return false;
      if (!matchesAskBucket(f, askBucket)) return false;
      if (!matchesTraction(f, traction)) return false;
      if (savedOnly && !savedIds.has(s.id)) return false;
      if (thesisOnly && thesis) {
        const industryOk = thesis.industries.length === 0 || thesis.industries.some((i) => sameSector(s.industry, i));
        const stageOk = thesis.stages.length === 0 || thesis.stages.includes(s.stage);
        if (!industryOk || !stageOk) return false;
      }
      return true;
    });
    if (sort === "raising") {
      list.sort((a, b) => Number(!!fundraising.get(b.id)?.is_raising) - Number(!!fundraising.get(a.id)?.is_raising));
    }
    return list;
  }, [startups, fundraising, debouncedSearch, filterStage, sector, raisingOnly, askBucket, traction, savedOnly, savedIds, thesisOnly, thesis, sort]);

  const activeFilters =
    (filterStage !== "all" ? 1 : 0) +
    (sector !== "all" ? 1 : 0) +
    (raisingOnly ? 1 : 0) +
    (askBucket !== "any" ? 1 : 0) +
    (traction !== "any" ? 1 : 0) +
    (savedOnly ? 1 : 0) +
    (thesisOnly && thesis ? 1 : 0);

  const clearFilters = () => {
    setFilterStage("all");
    setSector("all");
    setRaisingOnly(false);
    setAskBucket("any");
    setTraction("any");
    setSavedOnly(false);
    setThesisOnly(false);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-8 h-8 border-2 border-white/20 border-t-white rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <>
      {/* Search & Filters */}
      <div className="flex flex-col md:flex-row gap-4 mb-8">
        <div className="relative flex-1">
          <Icon name="search" className="absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[20px]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search startups by name or industry"
            className="w-full bg-surface-container-high border border-white/10 rounded-xl pl-10 pr-4 py-3 text-sm text-white focus:border-white/40 focus:outline-none transition-colors"
            placeholder="Search by name or industry..."
          />
        </div>
        <div className="flex gap-2 flex-wrap" role="group" aria-label="Filter by stage">
          {STAGES.map(
            (stage) => (
              <button
                key={stage}
                onClick={() => setFilterStage(stage)}
                className={`px-3 py-2 rounded-xl text-xs font-medium border transition-all first-letter:uppercase ${
                  filterStage === stage
                    ? "bg-graphite text-cloud border-graphite"
                    : "bg-surface-container-high border-white/10 text-on-surface-variant hover:border-white/20"
                }`}
              >
                {stage === "all" ? "All stages" : stageLabel(stage)}
              </button>
            )
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 -mt-4 mb-6" role="group" aria-label="More filters">
        <select aria-label="Sector" value={sector} onChange={(e) => setSector(e.target.value)} className={selectCls}>
          <option value="all">All sectors</option>
          {sectors.map((x) => (
            <option key={x} value={x}>{x}</option>
          ))}
        </select>
        {profile && (
          <>
            <select aria-label="Ask size" value={askBucket} onChange={(e) => setAskBucket(e.target.value)} className={selectCls}>
              {ASK_BUCKETS.map((b) => (
                <option key={b.value} value={b.value}>{b.label}</option>
              ))}
            </select>
            <select aria-label="Traction" value={traction} onChange={(e) => setTraction(e.target.value)} className={selectCls}>
              {TRACTION_LEVELS.map((t) => (
                <option key={t.value} value={t.value}>{t.label}</option>
              ))}
            </select>
            <button
              type="button"
              aria-pressed={raisingOnly}
              onClick={() => setRaisingOnly((v) => !v)}
              className={`px-3 py-2 rounded-xl text-xs font-medium border transition-all ${
                raisingOnly ? "bg-graphite text-cloud" : "bg-surface-container-high border-white/10 text-on-surface-variant hover:border-white/20"
              }`}
            >
              Raising now
            </button>
            <button
              type="button"
              aria-pressed={savedOnly}
              onClick={() => setSavedOnly((v) => !v)}
              className={`px-3 py-2 rounded-xl text-xs font-medium border transition-all ${
                savedOnly ? "bg-white/15 border-white/30 text-white" : "bg-surface-container-high border-white/10 text-on-surface-variant hover:border-white/20"
              }`}
            >
              Saved ({savedIds.size})
            </button>
            {thesis && (
              <button
                type="button"
                aria-pressed={thesisOnly}
                onClick={() => setThesisOnly((v) => !v)}
                title="Sectors and stages from your investor preferences"
                className={`px-3 py-2 rounded-xl text-xs font-medium border transition-all ${
                  thesisOnly ? "bg-white/15 border-white/30 text-white" : "bg-surface-container-high border-white/10 text-on-surface-variant hover:border-white/20"
                }`}
              >
                Matches my thesis
              </button>
            )}
            <select aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} className={selectCls}>
              <option value="newest">Newest first</option>
              <option value="raising">Raising first</option>
            </select>
          </>
        )}
        {activeFilters > 0 && (
          <button type="button" onClick={clearFilters} className="px-3 py-2 rounded-xl text-xs font-medium text-red-400 hover:bg-red-500/10">
            Clear filters
          </button>
        )}
        <span className="text-xs text-on-surface-variant ml-auto">
          {filtered.length} startup{filtered.length === 1 ? "" : "s"}
        </span>
      </div>

      {askBucket !== "any" && (
        <p className="mb-4 text-xs text-on-surface-variant">
          Ask size finds only startups that share their amount with you. Founders approve this per investor.
        </p>
      )}

      {filtered.length > 0 ? (
        <ul className="border-t-2 border-white">
          {filtered.map((startup) => {
            const f = fundraising.get(startup.id);
            const top = keyMetrics(f).slice(0, 2);
            const saved = savedIds.has(startup.id);
            return (
              <li key={startup.id} className="flex flex-col justify-between gap-x-10 gap-y-5 border-b border-white/15 py-7 md:flex-row md:items-center">
                <div className="flex min-w-0 items-start gap-5">
                  {startup.logo_url ? (
                    <OptimizedImage src={startup.logo_url} alt="" width={64} height={64} className="h-14 w-14 shrink-0 rounded-xl object-cover sm:h-16 sm:w-16" />
                  ) : (
                    <span aria-hidden="true" className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-graphite text-2xl font-bold text-cloud sm:h-16 sm:w-16">
                      {startup.name.charAt(0)}
                    </span>
                  )}
                  <div className="min-w-0">
                    <h2 className="text-2xl font-bold text-white">
                      <Link
                        href={`/startup/${startup.slug}${f && profile?.role === "investor" ? "?tab=fundraising" : ""}`}
                        className="underline-offset-4 hover:underline"
                      >
                        {startup.name}
                      </Link>
                    </h2>
                    <p className="text-on-surface-variant">
                      {[startup.industry || "Technology", startup.stage ? `${stageLabel(startup.stage)} stage` : null, `${startup.team_size || 1} ${(startup.team_size || 1) === 1 ? "person" : "people"}`].filter(Boolean).join(", ")}
                    </p>
                    {(f?.one_liner || startup.description) && (
                      <p className="mt-2 line-clamp-2 max-w-[44rem] text-[17px] leading-relaxed text-on-surface">{f?.one_liner || startup.description}</p>
                    )}
                    {(f?.is_raising || top.length > 0) && (
                      <p className="mt-2 text-[15px] text-on-surface-variant">
                        {f?.is_raising && (
                          <strong className="font-semibold text-white">
                            Raising{f.ask_amount ? ` ${formatMoney(f.ask_amount, f.currency)}` : ""}
                            {f.round_type ? `, ${labelFor(ROUND_TYPES, f.round_type)}` : ""}
                            {top.length > 0 ? ". " : ""}
                          </strong>
                        )}
                        {top.map((m) => `${m.value} ${m.label.toLowerCase()}`).join(", ")}
                      </p>
                    )}
                    <StartupBadgeRow badges={badges[startup.id]} showReply={false} className="mt-3" />
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <button
                    type="button"
                    onClick={() => handleSave(startup.id)}
                    aria-label={saved ? `Remove ${startup.name} from saved` : `Save ${startup.name}`}
                    className="flex h-11 w-11 items-center justify-center rounded-lg border border-white/30 text-white transition-colors hover:border-white"
                  >
                    <Icon name="bookmark" filled={saved} />
                  </button>
                  <Link href={`/startup/${startup.slug}/journey`} className="inline-flex min-h-11 items-center rounded-lg border border-white/30 px-5 text-[15px] font-semibold text-white transition-colors hover:border-white">
                    See progress
                  </Link>
                  {startup.owner_id && startup.owner_id === profile?.id ? null : (
                    <button
                      type="button"
                      onClick={() => handleFollow(startup.id)}
                      className={`min-h-11 rounded-lg px-5 text-[15px] font-semibold ${followedIds.has(startup.id) ? "border border-white/30 text-white hover:border-white" : "bg-primary text-on-primary"}`}
                    >
                      {followedIds.has(startup.id) ? "Following" : "Follow"}
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="glass-panel p-12 rounded-2xl border border-white/10 text-center">
          <Art name="discover" size={112} className="mx-auto mb-4" />
          <h2 className="text-lg font-bold text-white mb-2">
            No startups found
          </h2>
          <p className="text-sm text-on-surface-variant">
            Try adjusting your search or filters, or explore{" "}
            <Link href="/opportunities" className="text-white underline">
              open startup opportunities
            </Link>
            .
          </p>
        </div>
      )}
    </>
  );
}
