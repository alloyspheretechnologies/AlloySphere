"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { startupService } from "@/lib/services/startup.service";
import { profileService } from "@/lib/services/profile.service";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { toast } from "@/components/shared/toast";
import type { PublicStartup } from "@/lib/seo/public-data";

interface DiscoverClientProps {
  initialStartups: PublicStartup[];
  initialQuery?: string;
}

export function DiscoverClient({
  initialStartups,
  initialQuery = "",
}: DiscoverClientProps) {
  const [startups, setStartups] = useState<any[]>(initialStartups);
  const [search, setSearch] = useState(initialQuery);
  const [debouncedSearch, setDebouncedSearch] = useState(initialQuery);
  const [filterStage, setFilterStage] = useState("all");
  const [loading, setLoading] = useState(initialStartups.length === 0);
  const [profile, setProfile] = useState<any>(null);
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());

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

      if (startupsRes.data && startupsRes.data.length > 0) {
        setStartups(startupsRes.data);
      }
      setProfile(profileRes.data);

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

  const filtered = startups.filter((s) => {
    const matchesSearch =
      !debouncedSearch ||
      s.name.toLowerCase().includes(debouncedSearch.toLowerCase()) ||
      s.industry?.toLowerCase().includes(debouncedSearch.toLowerCase()) ||
      s.description?.toLowerCase().includes(debouncedSearch.toLowerCase());
    const matchesStage = filterStage === "all" || s.stage === filterStage;
    return matchesSearch && matchesStage;
  });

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
          {["all", "idea", "mvp", "seed", "series_a", "series_b", "growth"].map(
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
                {stage === "all" ? "All Stages" : stage.replace("_", " ")}
              </button>
            )
          )}
        </div>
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
                    {startup.stage?.replace("_", " ")}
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
              {startup.description && (
                <p className="text-xs text-on-surface-variant mb-4 line-clamp-2">
                  {startup.description}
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
                  Journey &rarr;
                </Link>
              </div>

              <div className="flex gap-3">
                <Link
                  href={`/startup/${startup.slug}`}
                  className="flex-1 py-2 bg-white/5 hover:bg-white/10 text-white rounded-xl transition-colors border border-white/10 hover:border-white/20 text-sm font-semibold text-center btn-glow"
                >
                  View Profile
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
