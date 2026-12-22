"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { pitchRequestService } from "@/lib/services/pitch-request.service";
import { fundraisingService } from "@/lib/services/fundraising.service";
import { profileService } from "@/lib/services/profile.service";
import { Modal } from "@/components/shared/modal";
import { ProfileLink } from "@/components/shared/profile-link";
import { OptimizedImage } from "@/components/shared/optimized-image";
import { toast } from "@/components/shared/toast";
import { PitchReportPanel } from "@/components/automation/pitch-report-panel";
import { automationService } from "@/lib/services/automation.service";
import type { PitchReport } from "@/lib/automation/pitch-report-types";

/** Renders text with http(s) links made clickable (e.g. a pitch deck link in a founder's reply). */
function Linkified({ text }: { text: string }) {
  const parts = text.split(/(https?:\/\/[^\s]+)/g);
  return (
    <>
      {parts.map((part, i) =>
        /^https?:\/\//.test(part) ? (
          <a key={i} href={part} target="_blank" rel="noopener noreferrer nofollow" className="text-primary underline break-all">
            {part}
          </a>
        ) : (
          <span key={i}>{part}</span>
        )
      )}
    </>
  );
}

type Direction = "incoming" | "sent";

function directionOf(req: any, role: string | null): Direction {
  const startedBy = req.initiated_by || "investor";
  if (role === "investor") return startedBy === "investor" ? "sent" : "incoming";
  return startedBy === "founder" ? "sent" : "incoming";
}

const STATUS_STYLE: Record<string, { bg: string; text: string }> = {
  pending: { bg: "bg-blue-500/20", text: "text-blue-400" },
  viewed: { bg: "bg-amber-500/20", text: "text-amber-400" },
  accepted: { bg: "bg-emerald-500/20", text: "text-emerald-400" },
  declined: { bg: "bg-red-500/20", text: "text-red-400" },
  expired: { bg: "bg-white/5", text: "text-on-surface-variant" },
};

export default function PitchRequestsPage() {
  const [requests, setRequests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Direction>("incoming");
  const [filter, setFilter] = useState("all");
  const [role, setRole] = useState<string | null>(null);

  // Investors: AI reports, and which new pitches get one without asking.
  const [reports, setReports] = useState<Record<string, PitchReport>>({});
  const [autoReportIds, setAutoReportIds] = useState<Set<string>>(new Set());

  // Modal state
  const [showModal, setShowModal] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState<any>(null);
  const [actionType, setActionType] = useState<"accepted" | "declined">("accepted");
  const [responseText, setResponseText] = useState("");
  const [shareDataRoom, setShareDataRoom] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const loadData = async () => {
    try {
      const { data: profile } = await profileService.getCurrentProfile();
      if (!profile) return;
      setRole(profile.role);
      const { data: reqs, error } = await pitchRequestService.getAllForProfile(profile.id, profile.role);
      if (error) console.error("Error fetching pitch requests:", error);
      if (profile.role === "investor") {
        const [written, settings] = await Promise.all([
          automationService.getReports((reqs || []).map((r: any) => r.id)),
          automationService.getSettings(profile.id),
        ]);
        setReports(written);
        if (settings.data.auto_report) {
          // A few at a time, so opening this page never starts dozens of AI calls.
          const fresh = (reqs || [])
            .filter((r: any) => directionOf(r, profile.role) === "incoming" && r.status === "pending" && !written[r.id])
            .slice(0, 3);
          setAutoReportIds(new Set(fresh.map((r: any) => r.id)));
        }
      }
      setRequests(reqs || []);
      // With nothing incoming, open the requests the user sent.
      const list = reqs || [];
      if (!list.some((r: any) => directionOf(r, profile.role) === "incoming") && list.length > 0) {
        setTab("sent");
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

  const handleOpenModal = (req: any, type: "accepted" | "declined") => {
    setSelectedRequest(req);
    setActionType(type);
    setResponseText("");
    setShareDataRoom(true);
    setShowModal(true);
  };

  const isFounderAnsweringPitch = role !== "investor" && selectedRequest && (selectedRequest.initiated_by || "investor") === "investor";

  const handleSubmitResponse = async () => {
    if (!selectedRequest || submitting) return;
    setSubmitting(true);
    try {
      const { error } = await pitchRequestService.respondToPitchRequest(
        selectedRequest.id,
        actionType,
        responseText || undefined
      );
      if (error) {
        toast.error("Failed to send response. Please try again.");
        return;
      }
      if (actionType === "accepted" && isFounderAnsweringPitch && shareDataRoom) {
        const { error: grantError } = await fundraisingService.grantAccess(
          selectedRequest.startup_id,
          selectedRequest.investor_id,
          30
        );
        if (grantError) {
          toast.error("Response sent, but the data room could not be shared. Try again from Data Room.");
        }
      }
      toast.success(actionType === "accepted" ? "Accepted. Continue the conversation in Messages." : "Request declined.");
      await loadData();
      setShowModal(false);
    } catch (e) {
      console.error(e);
      toast.error("Failed to send response. Please check your connection.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleWithdraw = async (req: any) => {
    const target = role === "investor" ? req.startup?.name || "this startup" : req.investor?.name || "this investor";
    if (!confirm(`Withdraw your request to ${target}?`)) return;
    const { error } = await pitchRequestService.cancelPitchRequest(req.id);
    if (error) {
      toast.error("Could not withdraw the request. Please try again.");
      return;
    }
    toast.success("Request withdrawn.");
    setRequests((prev) => prev.filter((r) => r.id !== req.id));
  };

  const inTab = requests.filter((r) => directionOf(r, role) === tab);
  const filtered = filter === "all" ? inTab : inTab.filter((r) => r.status === filter);
  const incomingPending = requests.filter((r) => directionOf(r, role) === "incoming" && r.status === "pending").length;

  if (loading)
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-8 h-8 border-2 border-white/20 border-t-white rounded-full animate-spin" />
      </div>
    );

  const isInvestor = role === "investor";

  return (
    <div className="w-full max-w-[1200px] mx-auto animate-in fade-in pb-12">
      <header className="mb-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-on-surface">{isInvestor ? "Pitches & Intros" : "Investor Requests"}</h1>
          <p className="text-on-surface-variant mt-2 max-w-2xl">
            {isInvestor
              ? "Founders who asked you for an intro, and the pitches you requested. Accept to continue in Messages."
              : "Investors who asked for your pitch, and the intros you requested. Accept to continue in Messages."}
          </p>
        </div>
        <Link
          href={isInvestor ? "/discover" : "/investments"}
          className="px-4 py-2 rounded-xl bg-primary text-on-primary text-sm font-semibold hover:bg-primary/90 text-center"
        >
          {isInvestor ? "Find startups" : "Find investors"}
        </Link>
      </header>

      <div className="flex gap-1 mb-4 border-b border-white/5" role="tablist">
        {(["incoming", "sent"] as Direction[]).map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            onClick={() => {
              setTab(t);
              setFilter("all");
            }}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors ${
              tab === t ? "text-white border-white" : "text-on-surface-variant border-transparent hover:text-white"
            }`}
          >
            {t === "incoming" ? (isInvestor ? "Intro requests" : "Pitch requests") : isInvestor ? "Pitches I requested" : "Intros I requested"}
            {t === "incoming" && incomingPending > 0 && (
              <span className="ml-2 px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-400 text-[10px] font-bold">{incomingPending}</span>
            )}
          </button>
        ))}
      </div>

      <div className="flex gap-2 mb-6 flex-wrap">
        {["all", "pending", "accepted", "declined"].map((s) => (
          <button
            key={s}
            onClick={() => setFilter(s)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all capitalize ${
              filter === s
                ? "bg-primary text-on-primary border-primary"
                : "bg-surface-container-high border-white/10 text-on-surface-variant hover:border-white/20"
            }`}
          >
            {s === "all" ? `All (${inTab.length})` : `${s} (${inTab.filter((r) => r.status === s).length})`}
          </button>
        ))}
      </div>

      {filtered.length > 0 ? (
        <div className="space-y-4">
          {filtered.map((req: any) => {
            const cfg = STATUS_STYLE[req.status] || STATUS_STYLE.pending;
            const investor = req.investor || {};
            const founder = req.founder || {};
            const startup = req.startup || {};
            const direction = directionOf(req, role);
            const isIntro = (req.initiated_by || "investor") === "founder";
            const kindLabel = isIntro ? "Intro request" : "Pitch request";
            const counterpartId = isInvestor ? req.founder_id : req.investor_id;

            return (
              <div key={req.id} className="glass-panel p-6 rounded-xl border border-white/10 hover:border-white/20 transition-all">
                <div className="flex flex-col md:flex-row justify-between md:items-start gap-4 mb-4">
                  {isInvestor ? (
                    <div className="flex gap-4 items-start">
                      <Link href={`/startup/${startup.slug}?tab=fundraising`}>
                        {startup.logo_url ? (
                          <OptimizedImage src={startup.logo_url} alt={`${startup.name || "Startup"} logo`} width={48} height={48} className="w-12 h-12 rounded-xl object-cover border border-white/10" />
                        ) : (
                          <div className="w-12 h-12 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-xl font-bold text-white">
                            {(startup.name || "S").charAt(0)}
                          </div>
                        )}
                      </Link>
                      <div>
                        <h3 className="text-base font-bold text-white flex items-center gap-2 flex-wrap">
                          <Link href={`/startup/${startup.slug}?tab=fundraising`} className="hover:underline">{startup.name || "Startup"}</Link>
                          <span className={`text-[10px] uppercase tracking-wider px-2 py-0.5 rounded font-bold ${cfg.bg} ${cfg.text}`}>{req.status}</span>
                        </h3>
                        <p className="text-sm text-on-surface-variant capitalize">
                          {[startup.industry, startup.stage?.replace("_", " ")].filter(Boolean).join(" • ") || "Startup"}
                        </p>
                        <div className="text-xs text-on-surface-variant mt-1">
                          {isIntro ? (
                            <>
                              <ProfileLink profileId={founder.id} className="font-semibold text-white hover:underline">{founder.name || "The founder"}</ProfileLink> asked you for an intro
                            </>
                          ) : (
                            "You requested a pitch"
                          )}{" "}
                          • {new Date(req.created_at).toLocaleDateString()}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="flex gap-4 items-start">
                      <ProfileLink profileId={investor.id} role="investor">
                        {investor.avatar_url ? (
                          <OptimizedImage src={investor.avatar_url} alt={`${investor.name || "Investor"} avatar`} width={48} height={48} className="w-12 h-12 rounded-xl object-cover border border-white/10" />
                        ) : (
                          <div className="w-12 h-12 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-xl font-bold text-white">
                            {(investor.name || "I").charAt(0)}
                          </div>
                        )}
                      </ProfileLink>
                      <div>
                        <h3 className="text-base font-bold text-white flex items-center gap-2 flex-wrap">
                          <ProfileLink profileId={investor.id} role="investor" className="hover:underline">{investor.name || "Investor"}</ProfileLink>
                          <span className={`text-[10px] uppercase tracking-wider px-2 py-0.5 rounded font-bold ${cfg.bg} ${cfg.text}`}>{req.status}</span>
                        </h3>
                        <p className="text-sm text-on-surface-variant">{investor.headline || "Investor"}</p>
                        <div className="text-xs text-on-surface-variant mt-1">
                          {kindLabel} for <span className="font-semibold text-white">{startup.name || "your startup"}</span> •{" "}
                          {new Date(req.created_at).toLocaleDateString()}
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="flex items-center gap-2 shrink-0">
                    {direction === "sent" && req.status === "pending" && (
                      <button
                        type="button"
                        onClick={() => handleWithdraw(req)}
                        className="px-4 py-1.5 text-xs font-semibold rounded-lg border border-white/10 text-on-surface-variant hover:text-red-400 hover:bg-white/5 transition-colors"
                      >
                        Withdraw
                      </button>
                    )}
                    {direction === "incoming" && req.status === "pending" && (
                      <>
                        <button
                          onClick={() => handleOpenModal(req, "declined")}
                          className="px-4 py-1.5 text-xs font-semibold rounded-lg border border-red-500/30 text-red-400 hover:bg-red-500/10 transition-colors"
                        >
                          Decline
                        </button>
                        <button
                          onClick={() => handleOpenModal(req, "accepted")}
                          className="px-4 py-1.5 text-xs font-semibold rounded-lg bg-emerald-500 text-black hover:bg-emerald-400 transition-colors"
                        >
                          Accept
                        </button>
                      </>
                    )}
                    {req.status === "accepted" && counterpartId && (
                      <Link
                        href={`/messages?to=${counterpartId}`}
                        className="px-4 py-1.5 text-xs font-semibold rounded-lg bg-primary text-on-primary hover:bg-primary/90 transition-colors"
                      >
                        {isInvestor ? "Message founder" : "Message investor"}
                      </Link>
                    )}
                  </div>
                </div>

                {req.message && (
                  <div className="mt-2 bg-surface-container-high rounded-xl p-4 border border-white/5">
                    <div className="text-xs font-semibold text-on-surface-variant mb-1 uppercase tracking-wider">
                      {direction === "sent" ? "Your message" : isInvestor ? "Message from the founder" : "Message from the investor"}
                    </div>
                    <p className="text-sm text-white whitespace-pre-wrap break-words">&ldquo;{req.message}&rdquo;</p>
                  </div>
                )}

                {req.response && (
                  <div className="mt-3 bg-white/5 rounded-xl p-4 border border-white/5">
                    <div className="text-xs font-semibold text-on-surface-variant mb-1 uppercase tracking-wider">
                      {direction === "incoming" ? "Your response" : isInvestor ? "Founder's response" : "Investor's response"}
                    </div>
                    <p className="text-sm text-white whitespace-pre-wrap break-words">
                      <Linkified text={req.response} />
                    </p>
                  </div>
                )}

                {isInvestor && req.status !== "declined" && (isIntro || req.status === "accepted") && (
                  <PitchReportPanel pitchRequestId={req.id} startupSlug={startup.slug} initial={reports[req.id]} auto={autoReportIds.has(req.id)} />
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="glass-panel p-12 rounded-2xl border border-white/10 text-center">
          <span className="material-symbols-outlined text-[48px] text-on-surface-variant mb-4 block">handshake</span>
          <h3 className="text-lg font-bold text-white mb-2">Nothing here yet</h3>
          <p className="text-sm text-on-surface-variant mb-6 max-w-md mx-auto">
            {tab === "incoming"
              ? isInvestor
                ? "When a founder asks you for an intro, it appears here."
                : "When an investor asks for your pitch, it appears here. A complete investor profile helps them find you."
              : isInvestor
              ? "Open a startup's profile and use Request Pitch."
              : "Browse investors and use Request intro on the ones whose thesis fits your startup."}
          </p>
          <Link
            href={isInvestor ? "/discover" : tab === "incoming" ? "/workspace/fundraising" : "/investments"}
            className="px-6 py-2 bg-primary text-on-primary rounded-xl text-sm font-semibold hover:bg-primary/90 inline-block"
          >
            {isInvestor ? "Discover startups" : tab === "incoming" ? "Complete your investor profile" : "Find investors"}
          </Link>
        </div>
      )}

      {/* Response Modal */}
      <Modal
        open={showModal}
        onClose={() => setShowModal(false)}
        title={`${actionType === "accepted" ? "Accept" : "Decline"} ${
          (selectedRequest?.initiated_by || "investor") === "founder" ? "intro request" : "pitch request"
        }`}
        size="lg"
      >
        <div className="space-y-4">
          <div className="glass-panel p-4 rounded-xl border border-white/5">
            <div className="text-sm font-medium text-white">
              {isInvestor ? selectedRequest?.startup?.name : selectedRequest?.investor?.name}
            </div>
            <div className="text-xs text-on-surface-variant">
              {isInvestor ? selectedRequest?.founder?.name : selectedRequest?.investor?.headline}
            </div>
          </div>

          <div className="space-y-2">
            <label htmlFor="pitch-response" className="text-sm text-on-surface-variant font-medium">
              {actionType === "accepted"
                ? isFounderAnsweringPitch
                  ? "Your pitch or a short note"
                  : "A short note (optional)"
                : "Reason for declining (optional)"}
            </label>
            <textarea
              id="pitch-response"
              value={responseText}
              onChange={(e) => setResponseText(e.target.value)}
              maxLength={2000}
              className="w-full bg-surface-container-high border border-white/10 rounded-xl p-3 text-sm text-white focus:border-white/40 focus:outline-none min-h-[120px] resize-none"
              placeholder={
                actionType === "accepted"
                  ? isFounderAnsweringPitch
                    ? "Introduce your startup, add a link, or suggest a time to talk..."
                    : "Suggest a time to talk or what you'd like to see first..."
                  : "Let them know why, so they can improve..."
              }
            />
          </div>

          {actionType === "accepted" && isFounderAnsweringPitch && (
            <label className="flex items-start gap-3 text-sm text-on-surface-variant cursor-pointer">
              <input
                type="checkbox"
                checked={shareDataRoom}
                onChange={(e) => setShareDataRoom(e.target.checked)}
                className="mt-1"
              />
              <span>
                Also share my data room with this investor for 30 days. They will see your investor documents; internal files stay private. You can revoke access any time in{" "}
                <Link href="/workspace/data-room" className="text-white underline">Data Room</Link>.
              </span>
            </label>
          )}

          <div className="flex justify-end gap-3 pt-4 border-t border-white/5">
            <button onClick={() => setShowModal(false)} className="px-4 py-2 text-sm text-on-surface-variant hover:text-white" disabled={submitting}>
              Cancel
            </button>
            <button
              onClick={handleSubmitResponse}
              disabled={submitting || (actionType === "accepted" && isFounderAnsweringPitch && !responseText.trim())}
              className={`px-6 py-2 rounded-xl text-sm font-semibold disabled:opacity-50 transition-all ${
                actionType === "accepted" ? "bg-emerald-500 text-black hover:bg-emerald-400" : "bg-red-500 text-white hover:bg-red-400"
              }`}
            >
              {submitting ? "Sending..." : actionType === "accepted" ? "Accept" : "Decline"}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
