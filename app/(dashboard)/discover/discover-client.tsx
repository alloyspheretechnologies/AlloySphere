"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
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
}

const stageLabel = (stage?: string | null) =>
  stage === "mvp" ? "MVP" : (stage ?? "").replace("_", " ");

export function DiscoverClient({
  initialStartups,
  initialQuery = "",
}: DiscoverClientProps) {
  const [startups, setStartups] = useState<any[]>(initialStartups);
  const badges = useStartupBadges(startups.map((s: any) => s.id));
  const [search, setSearch] = useState(initialQuery);
  const [debouncedSearch, setDebouncedSearch] = useState(initialQuery);
  const [filterStage, setFilterStage] = useState("all");
  const [loading, setLoading] = useState(initialStartups.length === 0);
  const [profile, setProfile] = useState<any>(null);
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [fundraising, setFundraising] = useState<Map<string, StartupFundraising>>(new Map());
  const [thesis, setThesis] = useState<{ industries: string[]; stages: string[] } | null>(null);
  const [sector, setSector] = useState("all");
  const [raisingOnly, setRaisingOnly] = useState(false);
  const [askBucket, setAskBucket] = useState("any");
  const [traction, setTraction] = useState("any");
  const [savedOnly, setSavedOnly] = useState(false);
  const [thesisOnly, setThesisOnly] = useState(false);
  const [sort, setSort] = useState<"newest" | "raising">("newest");

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(timer);
  }, [search]);

  const loadUserAndRefresh = async () => {
    try {
      const [startupsRes, profileRes] = await Promise.all([
        startupService.listStartups({ pageSize: 50 }),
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
    const supabase = getSupabaseBrowserClient();
    const { error } = await supabase
      .from("startup_followers")
      .upsert({ startup_id: startupId, user_id: profile.id });
    if (error) {
      toast.error("Unable to follow startup right now.");
    } else {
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
    (thesisOnly ? 1 : 0);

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
          <span
            aria-hidden="true"
            className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[20px]"
          >
            search
          </span>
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
                className={`px-3 py-2 rounded-xl text-xs font-medium border transition-all capitalize ${
                  filterStage === stage
                    ? "bg-primary text-on-primary border-primary"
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
                raisingOnly ? "bg-emerald-500/20 border-emerald-500/30 text-emerald-400" : "bg-surface-container-high border-white/10 text-on-surface-variant hover:border-white/20"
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

      {filtered.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((startup) => (
            <article
              key={startup.id}
              className="glass-panel p-6 rounded-2xl border border-white/10 hover:border-white/20 transition-all holographic-lift flex flex-col"
            >
              <div className="flex justify-between items-start mb-5">
                {startup.logo_url ? (
                  <Image
                    src={startup.logo_url}
                    alt={`${startup.name} logo`}
                    width={48}
                    height={48}
                    className="w-12 h-12 rounded-xl object-cover border border-white/10"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-xl bg-white/5 flex items-center justify-center border border-white/10">
                    <span className="text-lg font-bold text-white">
                      {startup.name.charAt(0)}
                    </span>
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <span className="bg-white/5 text-on-surface-variant px-2 py-1 rounded text-xs font-semibold capitalize">
                    {stageLabel(startup.stage)}
                  </span>
                  <button
                    onClick={() => handleSave(startup.id)}
                    aria-label={
                      savedIds.has(startup.id)
                        ? `Remove ${startup.name} from saved`
                        : `Save ${startup.name}`
                    }
                    className="p-1 rounded hover:bg-white/5 transition-colors"
                  >
                    <span
                      className={`material-symbols-outlined text-[20px] ${
                        savedIds.has(startup.id)
                          ? "text-white"
                          : "text-on-surface-variant"
                      }`}
                      style={
                        savedIds.has(startup.id)
                          ? { fontVariationSettings: "'FILL' 1" }
                          : undefined
                      }
                    >
                      bookmark
                    </span>
                  </button>
                </div>
              </div>

              <h2 className="text-xl font-bold text-white mb-1">
                <Link
                  href={`/startup/${startup.slug}`}
                  className="hover:underline"
                >
                  {startup.name}
                </Link>
              </h2>
              <p className="text-sm text-on-surface-variant mb-2">
                {startup.industry || "Technology"}
              </p>
              {(() => {
                const f = fundraising.get(startup.id);
                const top = keyMetrics(f).slice(0, 2);
                return f?.is_raising || top.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5 mb-3">
                    {f?.is_raising && (
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/20">
                        Raising{f.ask_amount ? ` ${formatMoney(f.ask_amount, f.currency)}` : ""}
                        {f.round_type ? ` • ${labelFor(ROUND_TYPES, f.round_type)}` : ""}
                      </span>
                    )}
                    {top.map((m) => (
                      <span key={m.label} className="px-2 py-0.5 rounded-full text-[11px] bg-white/5 text-on-surface-variant border border-white/10">
                        {m.value} {m.label.toLowerCase()}
                      </span>
                    ))}
                  </div>
                ) : null;
              })()}
              <StartupBadgeRow badges={badges[startup.id]} showReply={false} className="mb-3" />
              {(fundraising.get(startup.id)?.one_liner || startup.description) && (
                <p className="text-xs text-on-surface-variant mb-4 line-clamp-2">
                  {fundraising.get(startup.id)?.one_liner || startup.description}
                </p>
              )}

              <div className="flex items-center gap-4 text-sm text-on-surface-variant mb-5 border-t border-white/5 pt-4 mt-auto">
                <span className="flex items-center gap-1">
                  <span
                    aria-hidden="true"
                    className="material-symbols-outlined text-[16px]"
                  >
                    group
                  </span>{" "}
                  {startup.team_size || 1}
                </span>
                <Link
                  href={`/startup/${startup.slug}/journey`}
                  className="text-xs hover:text-white transition-colors"
                >
                  See progress
                </Link>
              </div>

              <div className="flex gap-3">
                <Link
                  href={`/startup/${startup.slug}${fundraising.has(startup.id) && profile?.role === "investor" ? "?tab=fundraising" : ""}`}
                  className="flex-1 py-2 bg-white/5 hover:bg-white/10 text-white rounded-xl transition-colors border border-white/10 hover:border-white/20 text-sm font-semibold text-center btn-glow"
                >
                  View profile
                </Link>
                <button
                  onClick={() => handleFollow(startup.id)}
                  className="py-2 px-4 bg-primary text-on-primary rounded-xl transition-all text-sm font-semibold hover:bg-primary/90"
                >
                  Follow
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="glass-panel p-12 rounded-2xl border border-white/10 text-center">
          <span
            aria-hidden="true"
            className="material-symbols-outlined text-[48px] text-on-surface-variant mb-4 block"
          >
            search_off
          </span>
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
