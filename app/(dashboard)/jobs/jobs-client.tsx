"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { opportunityService } from "@/lib/services/opportunity.service";
import { applicationService } from "@/lib/services/application.service";
import { profileService } from "@/lib/services/profile.service";
import { Modal } from "@/components/shared/modal";
import { toast } from "@/components/shared/toast";
import { AiDraftButton } from "@/components/ai/ai-draft-button";
import type { PublicOpportunity } from "@/lib/seo/public-data";

const JOBS_PAGE_SIZE = 30;

interface JobsClientProps {
  initialOpportunities: PublicOpportunity[];
}

export function JobsClient({ initialOpportunities }: JobsClientProps) {
  const [opportunities, setOpportunities] = useState<any[]>(initialOpportunities);
  const [loading, setLoading] = useState(initialOpportunities.length === 0);
  const [profile, setProfile] = useState<any>(null);
  const [search, setSearch] = useState("");
  const [filterCommit, setFilterCommit] = useState("all");

  // Apply modal
  const [showApply, setShowApply] = useState(false);
  const [applyOpp, setApplyOpp] = useState<any>(null);
  const [coverLetter, setCoverLetter] = useState("");
  const [applying, setApplying] = useState(false);
  const [appliedStatuses, setAppliedStatuses] = useState<Map<string, string>>(
    new Map()
  );

  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);

  const loadMore = async () => {
    if (loadingMore) return;
    setLoadingMore(true);
    try {
      const next = page + 1;
      const res = await opportunityService.listOpportunities({ pageSize: JOBS_PAGE_SIZE, page: next });
      if (res.error) throw res.error;
      setOpportunities((prev) => {
        const seen = new Set(prev.map((o) => o.id));
        return [...prev, ...(res.data || []).filter((o: any) => !seen.has(o.id))];
      });
      setPage(next);
      setTotalPages(res.totalPages);
    } catch (e) {
      console.error(e);
      toast.error("Couldn't load more opportunities. Please try again.");
    } finally {
      setLoadingMore(false);
    }
  };

  const loadData = async () => {
    try {
      const [oppsRes, profileRes] = await Promise.all([
        opportunityService.listOpportunities({ pageSize: JOBS_PAGE_SIZE }),
        profileService.getCurrentProfile(),
      ]);
      if (oppsRes.error) {
        toast.error("Couldn't refresh opportunities. Showing the last saved list.");
      } else if (oppsRes.data && oppsRes.data.length > 0) {
        setOpportunities(oppsRes.data);
        setPage(1);
        setTotalPages(oppsRes.totalPages);
      }
      setProfile(profileRes.data);

      if (profileRes.data) {
        const supabase = (
          await import("@/lib/supabase/client")
        ).getSupabaseBrowserClient();
        const { data: apps } = await supabase
          .from("applications")
          .select("opportunity_id, status")
          .eq("applicant_id", profileRes.data.id);
        const statusMap = new Map<string, string>();
        (apps || []).forEach((a: any) => statusMap.set(a.opportunity_id, a.status));
        setAppliedStatuses(statusMap);

        // Deep link from a public role page: /jobs?apply=<opportunity id>
        const applyId = new URLSearchParams(window.location.search).get("apply");
        const target = applyId
          ? (oppsRes.data || initialOpportunities).find((o: any) => o.id === applyId)
          : null;
        if (target && !statusMap.has(target.id)) {
          setApplyOpp(target);
          setShowApply(true);
        }
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleApply = async () => {
    if (!profile || !applyOpp) return;
    setApplying(true);
    try {
      const { error } = await applicationService.apply({
        opportunity_id: applyOpp.id,
        applicant_id: profile.id,
        startup_id: applyOpp.startup_id,
        cover_letter: coverLetter || null,
        resume_url: null,
        metadata: {},
      });
      if (error) {
        if (error.code === "23505") {
          setAppliedStatuses((prev) =>
            new Map(prev).set(applyOpp.id, "applied")
          );
          toast.info("You have already applied to this role.");
        } else {
          console.error(error);
          toast.error("Failed to submit application. Please try again.");
          return;
        }
      } else {
        setAppliedStatuses((prev) => new Map(prev).set(applyOpp.id, "applied"));
        toast.success(`Application submitted for ${applyOpp.title}.`);
      }
      setShowApply(false);
      setCoverLetter("");
      setApplyOpp(null);
    } catch (e) {
      console.error(e);
      toast.error("Unable to submit application right now.");
    } finally {
      setApplying(false);
    }
  };

  const filtered = opportunities.filter((o) => {
    const matchSearch =
      !search ||
      o.title?.toLowerCase().includes(search.toLowerCase()) ||
      o.startup_name?.toLowerCase().includes(search.toLowerCase());
    const matchCommit =
      filterCommit === "all" || o.commitment === filterCommit;
    return matchSearch && matchCommit;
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
      {/* Search & Filter */}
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
            aria-label="Search opportunities by role or company"
            className="w-full bg-surface-container-high border border-white/10 rounded-xl pl-10 pr-4 py-3 text-sm text-white focus:border-white/40 focus:outline-none"
            placeholder="Search roles or companies..."
          />
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by commitment">
          {["all", "full_time", "part_time", "contract", "internship", "equity_only"].map(
            (c) => (
              <button
                key={c}
                onClick={() => setFilterCommit(c)}
                className={`px-3 py-2 rounded-xl text-xs font-medium border transition-all capitalize ${
                  filterCommit === c
                    ? "bg-primary text-on-primary border-primary"
                    : "bg-surface-container-high border-white/10 text-on-surface-variant hover:border-white/20"
                }`}
              >
                {c === "all" ? "All Types" : c.replace("_", " ")}
              </button>
            )
          )}
        </div>
      </div>

      <div className="space-y-4">
        {filtered.length > 0 ? (
          filtered.map((opp: any) => (
            <article
              key={opp.id}
              className="glass-panel p-6 rounded-2xl border border-white/10 hover:border-white/20 transition-all holographic-lift flex flex-col md:flex-row justify-between md:items-center gap-4"
            >
              <div className="flex gap-4 items-center flex-1 min-w-0">
                {opp.startup_logo ? (
                  <Image
                    src={opp.startup_logo}
                    alt={`${opp.startup_name || "Startup"} logo`}
                    width={48}
                    height={48}
                    className="w-12 h-12 rounded-lg object-cover border border-white/10 shrink-0"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-xl font-bold text-white shrink-0">
                    {(opp.startup_name || "S").charAt(0)}
                  </div>
                )}
                <div className="min-w-0">
                  <h2 className="text-lg font-bold text-white">
                    <Link
                      href={`/opportunities/${opp.id}`}
                      className="hover:underline"
                    >
                      {opp.title}
                    </Link>
                  </h2>
                  <div className="text-sm text-on-surface-variant flex flex-wrap gap-x-2">
                    {opp.startup_slug ? (
                      <Link
                        href={`/startup/${opp.startup_slug}`}
                        className="hover:text-white transition-colors"
                      >
                        {opp.startup_name}
                      </Link>
                    ) : (
                      <span>{opp.startup_name}</span>
                    )}
                    <span>&bull;</span>
                    <span>{opp.location}</span>
                    <span>&bull;</span>
                    <span className="capitalize">
                      {opp.commitment?.replace("_", " ")}
                    </span>
                  </div>
                  {opp.required_skills?.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {opp.required_skills.slice(0, 4).map((s: string) => (
                        <span
                          key={s}
                          className="bg-white/5 text-on-surface-variant text-[10px] px-2 py-0.5 rounded font-medium"
                        >
                          {s}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                {opp.equity_range && (
                  <span className="text-xs text-on-surface-variant">
                    {opp.equity_range} equity
                  </span>
                )}
                <Link
                  href={`/opportunities/${opp.id}`}
                  className="px-4 py-2 bg-white/5 border border-white/10 text-white rounded-xl text-sm font-semibold hover:bg-white/10 transition-colors"
                >
                  Details
                </Link>
                {appliedStatuses.has(opp.id) ? (
                  <span
                    className={`px-4 py-2 rounded-xl text-xs font-bold ${
                      appliedStatuses.get(opp.id) === "accepted"
                        ? "bg-emerald-500/20 text-emerald-400"
                        : appliedStatuses.get(opp.id) === "rejected"
                        ? "bg-red-500/20 text-red-400"
                        : appliedStatuses.get(opp.id) === "interview"
                        ? "bg-amber-500/20 text-amber-400"
                        : appliedStatuses.get(opp.id) === "reviewing"
                        ? "bg-blue-500/20 text-blue-400"
                        : appliedStatuses.get(opp.id) === "withdrawn"
                        ? "bg-white/5 text-on-surface-variant"
                        : "bg-emerald-500/20 text-emerald-400"
                    } capitalize`}
                  >
                    {appliedStatuses.get(opp.id) === "applied"
                      ? "Applied"
                      : appliedStatuses.get(opp.id)?.replace("_", " ")}
                  </span>
                ) : (
                  <button
                    onClick={() => {
                      if (!profile) {
                        window.location.href = "/login";
                        return;
                      }
                      setApplyOpp(opp);
                      setShowApply(true);
                    }}
                    className="bg-primary text-on-primary px-6 py-2 rounded-xl transition-all font-semibold text-sm hover:bg-primary/90"
                  >
                    Apply
                  </button>
                )}
              </div>
            </article>
          ))
        ) : (
          <div className="glass-panel p-12 rounded-2xl border border-white/10 text-center">
            <span
              aria-hidden="true"
              className="material-symbols-outlined text-[48px] text-on-surface-variant mb-4 block"
            >
              work_off
            </span>
            <h2 className="text-lg font-bold text-white mb-2">
              No opportunities found
            </h2>
            <p className="text-sm text-on-surface-variant">
              Try adjusting your filters or explore{" "}
              <Link href="/discover" className="text-white underline">
                active startups
              </Link>
              .
            </p>
          </div>
        )}
      </div>

      {page < totalPages && (
        <div className="flex justify-center mt-8">
          <button
            type="button"
            onClick={loadMore}
            disabled={loadingMore}
            className="px-5 py-2 text-sm font-semibold text-white bg-white/5 border border-white/10 rounded-lg hover:bg-white/10 transition-all disabled:opacity-50"
          >
            {loadingMore ? "Loading..." : "Load more opportunities"}
          </button>
        </div>
      )}

      {/* Apply Modal */}
      <Modal
        open={showApply}
        onClose={() => setShowApply(false)}
        title={`Apply: ${applyOpp?.title || ""}`}
        size="lg"
      >
        <div className="space-y-4">
          <div className="glass-panel p-4 rounded-xl border border-white/5">
            <div className="text-sm font-medium text-white">
              {applyOpp?.startup_name}
            </div>
            <div className="text-xs text-on-surface-variant capitalize">
              {applyOpp?.commitment?.replace("_", " ")} &bull;{" "}
              {applyOpp?.location}
            </div>
          </div>
          <div className="space-y-2">
            <label className="text-sm text-on-surface-variant font-medium">
              Cover Letter
            </label>
            {applyOpp?.id && (
              <AiDraftButton
                label="Draft my note with AI"
                useLabel="Use as cover letter"
                getRequest={() => ({ task: "application_note", opportunityId: applyOpp.id, notes: coverLetter })}
                onUse={setCoverLetter}
              />
            )}
            <textarea
              value={coverLetter}
              onChange={(e) => setCoverLetter(e.target.value)}
              className="w-full bg-surface-container-high border border-white/10 rounded-xl p-3 text-sm text-white focus:border-white/40 focus:outline-none min-h-[120px] resize-none"
              placeholder="Tell the team why you're a great fit for this role..."
            />
          </div>
          <div className="flex justify-end gap-3 pt-4 border-t border-white/5">
            <button
              onClick={() => setShowApply(false)}
              className="px-4 py-2 text-sm text-on-surface-variant hover:text-white"
            >
              Cancel
            </button>
            <button
              onClick={handleApply}
              disabled={applying}
              className="px-6 py-2 bg-primary text-on-primary rounded-xl text-sm font-semibold hover:bg-primary/90 disabled:opacity-50"
            >
              {applying ? "Submitting..." : "Submit Application"}
            </button>
          </div>
        </div>
      </Modal>
    </>
  );
}
