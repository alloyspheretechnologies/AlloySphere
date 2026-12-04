"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { pitchRequestService } from "@/lib/services/pitch-request.service";
import { profileService } from "@/lib/services/profile.service";
import { Modal } from "@/components/shared/modal";
import { ProfileLink } from "@/components/shared/profile-link";
import { OptimizedImage } from "@/components/shared/optimized-image";
import { toast } from "@/components/shared/toast";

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

export default function PitchRequestsPage() {
  const [requests, setRequests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");
  const [role, setRole] = useState<string | null>(null);
  
  // Modal state
  const [showModal, setShowModal] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState<any>(null);
  const [actionType, setActionType] = useState<'accepted' | 'declined'>('accepted');
  const [responseText, setResponseText] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadData = async () => {
    try {
      const { data: profile } = await profileService.getCurrentProfile();
      if (!profile) return;
      setRole(profile.role);
      
      if (profile.role === 'investor') {
        const { data: reqs, error } = await pitchRequestService.getMyPitchRequests(profile.id);
        if (error) console.error("Error fetching pitch requests:", error);
        setRequests(reqs || []);
      } else {
        const { data: reqs, error } = await pitchRequestService.getIncomingPitchRequests(profile.id);
        if (error) console.error("Error fetching pitch requests:", error);
        setRequests(reqs || []);
      }
    } catch (e) { console.error(e); } finally { setLoading(false); }
  };

  useEffect(() => { loadData(); }, []);

  const handleOpenModal = (req: any, type: 'accepted' | 'declined') => {
    setSelectedRequest(req);
    setActionType(type);
    setResponseText("");
    setShowModal(true);
  };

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
      toast.success(
        actionType === "accepted"
          ? "Pitch request accepted and response sent."
          : "Pitch request declined."
      );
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
    if (!confirm(`Withdraw your pitch request to ${req.startup?.name || "this startup"}?`)) return;
    const { error } = await pitchRequestService.cancelPitchRequest(req.id);
    if (error) {
      toast.error("Could not withdraw the request. Please try again.");
      return;
    }
    toast.success("Pitch request withdrawn.");
    setRequests((prev) => prev.filter((r) => r.id !== req.id));
  };

  const filtered = filter === "all" ? requests : requests.filter((r) => r.status === filter);

  const statusConfig: Record<string, { bg: string; text: string }> = {
    pending: { bg: "bg-blue-500/20", text: "text-blue-400" },
    viewed: { bg: "bg-amber-500/20", text: "text-amber-400" },
    accepted: { bg: "bg-emerald-500/20", text: "text-emerald-400" },
    declined: { bg: "bg-red-500/20", text: "text-red-400" },
    expired: { bg: "bg-white/5", text: "text-on-surface-variant" },
  };

  if (loading) return <div className="flex items-center justify-center py-20"><div className="w-8 h-8 border-2 border-white/20 border-t-white rounded-full animate-spin" /></div>;

  return (
    <div className="w-full max-w-[1200px] mx-auto animate-in fade-in pb-12">
      <header className="mb-8">
        <h1 className="text-3xl font-bold text-on-surface">Pitch Requests</h1>
        <p className="text-on-surface-variant mt-2">
          {role === 'investor'
            ? "Track the pitches you've requested. When a founder accepts, their pitch appears here and you can message them."
            : "Investors who want to hear your pitch. Accept to share your deck or a short pitch, then continue in Messages."}
        </p>
      </header>

      <div className="flex gap-2 mb-6 flex-wrap">
        {["all", "pending", "accepted", "declined"].map((s) => (
          <button key={s} onClick={() => setFilter(s)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all capitalize ${
              filter === s ? "bg-primary text-on-primary border-primary" : "bg-surface-container-high border-white/10 text-on-surface-variant hover:border-white/20"
            }`}>
            {s === "all" ? `All (${requests.length})` : `${s} (${requests.filter(r => r.status === s).length})`}
          </button>
        ))}
      </div>

      {filtered.length > 0 ? (
        <div className="space-y-4">
          {filtered.map((req: any) => {
            const cfg = statusConfig[req.status] || statusConfig.pending;
            const investor = req.investor || {};
            const startup = req.startup || {};
            
            return (
              <div key={req.id} className="glass-panel p-6 rounded-xl border border-white/10 hover:border-white/20 transition-all">
                <div className="flex flex-col md:flex-row justify-between md:items-start gap-4 mb-4">
                  {role === 'investor' ? (
                    <div className="flex gap-4 items-start">
                      <Link href={`/startup/${startup.slug}`}>
                        {startup.logo_url ? (
                          <OptimizedImage src={startup.logo_url} alt={`${startup.name || "Startup"} logo`} width={48} height={48} className="w-12 h-12 rounded-xl object-cover border border-white/10" />
                        ) : (
                          <div className="w-12 h-12 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-xl font-bold text-white">
                            {(startup.name || "S").charAt(0)}
                          </div>
                        )}
                      </Link>
                      <div>
                        <h3 className="text-base font-bold text-white flex items-center gap-2">
                          <Link href={`/startup/${startup.slug}`} className="hover:underline">{startup.name || "Startup"}</Link>
                          <span className={`text-[10px] uppercase tracking-wider px-2 py-0.5 rounded font-bold ${cfg.bg} ${cfg.text}`}>{req.status}</span>
                        </h3>
                        <p className="text-sm text-on-surface-variant">{startup.industry || "Unknown Industry"}</p>
                        <div className="text-xs text-on-surface-variant mt-1">Requested a pitch • {new Date(req.created_at).toLocaleDateString()}</div>
                      </div>
                    </div>
                  ) : (
                    <div className="flex gap-4 items-start">
                      <ProfileLink profileId={investor.id}>
                        {investor.avatar_url ? (
                          <OptimizedImage src={investor.avatar_url} alt={`${investor.name || "Investor"} avatar`} width={48} height={48} className="w-12 h-12 rounded-xl object-cover border border-white/10" />
                        ) : (
                          <div className="w-12 h-12 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-xl font-bold text-white">
                            {(investor.name || "I").charAt(0)}
                          </div>
                        )}
                      </ProfileLink>
                      <div>
                        <h3 className="text-base font-bold text-white flex items-center gap-2">
                          <ProfileLink profileId={investor.id} role="investor" className="hover:underline">{investor.name || "Investor"}</ProfileLink>
                          <span className={`text-[10px] uppercase tracking-wider px-2 py-0.5 rounded font-bold ${cfg.bg} ${cfg.text}`}>{req.status}</span>
                        </h3>
                        <p className="text-sm text-on-surface-variant">{investor.headline || "Investor"}</p>
                        <div className="text-xs text-on-surface-variant mt-1">Requested a pitch for <span className="font-semibold text-white">{startup.name || 'Startup'}</span> • {new Date(req.created_at).toLocaleDateString()}</div>
                      </div>
                    </div>
                  )}
                  
                  {role === 'investor' && (
                    <div className="flex items-center gap-2 shrink-0">
                      {req.status === "pending" && (
                        <button type="button" onClick={() => handleWithdraw(req)}
                          className="px-4 py-1.5 text-xs font-semibold rounded-lg border border-white/10 text-on-surface-variant hover:text-red-400 hover:bg-white/5 transition-colors">
                          Withdraw
                        </button>
                      )}
                      {req.status === "accepted" && (
                        <Link href={`/messages?to=${req.founder_id}`}
                          className="px-4 py-1.5 text-xs font-semibold rounded-lg bg-primary text-on-primary hover:bg-primary/90 transition-colors">
                          Message founder
                        </Link>
                      )}
                    </div>
                  )}

                  {role !== 'investor' && req.status === "accepted" && (
                    <Link href={`/messages?to=${req.investor_id}`}
                      className="px-4 py-1.5 text-xs font-semibold rounded-lg bg-primary text-on-primary hover:bg-primary/90 transition-colors shrink-0">
                      Message investor
                    </Link>
                  )}

                  {role !== 'investor' && req.status === "pending" && (
                    <div className="flex items-center gap-2 shrink-0">
                      <button onClick={() => handleOpenModal(req, 'declined')}
                        className="px-4 py-1.5 text-xs font-semibold rounded-lg border border-red-500/30 text-red-400 hover:bg-red-500/10 transition-colors">
                        Decline
                      </button>
                      <button onClick={() => handleOpenModal(req, 'accepted')}
                        className="px-4 py-1.5 text-xs font-semibold rounded-lg bg-emerald-500 text-black hover:bg-emerald-400 transition-colors">
                        Accept & Send Report
                      </button>
                    </div>
                  )}
                </div>
                
                {req.message && (
                  <div className="mt-2 bg-surface-container-high rounded-xl p-4 border border-white/5">
                    <div className="text-xs font-semibold text-on-surface-variant mb-1 uppercase tracking-wider">{role === 'investor' ? "Your message" : "Message from investor"}</div>
                    <p className="text-sm text-white">&ldquo;{req.message}&rdquo;</p>
                  </div>
                )}
                
                {req.response && (
                  <div className="mt-3 bg-white/5 rounded-xl p-4 border border-white/5">
                    <div className="text-xs font-semibold text-on-surface-variant mb-1 uppercase tracking-wider">
                      {role === 'investor' ? "Founder's response" : "Your response"}
                    </div>
                    <p className="text-sm text-white whitespace-pre-wrap break-words"><Linkified text={req.response} /></p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="glass-panel p-12 rounded-2xl border border-white/10 text-center">
          <span className="material-symbols-outlined text-[48px] text-on-surface-variant mb-4 block">handshake</span>
          <h3 className="text-lg font-bold text-white mb-2">No pitch requests</h3>
          <p className="text-sm text-on-surface-variant mb-6">
            {role === 'investor' ? "Find a startup you like and use Request Pitch on its profile." : "When investors request a pitch from your startup, they will appear here."}
          </p>
          <Link href={role === 'investor' ? "/discover" : "/startup"} className="px-6 py-2 bg-primary text-on-primary rounded-xl text-sm font-semibold hover:bg-primary/90 inline-block">
            {role === 'investor' ? "Discover startups" : "Polish your startup profile"}
          </Link>
        </div>
      )}

      {/* Response Modal */}
      <Modal open={showModal} onClose={() => setShowModal(false)} title={actionType === 'accepted' ? "Accept Pitch Request" : "Decline Pitch Request"} size="lg">
        <div className="space-y-4">
          <div className="glass-panel p-4 rounded-xl border border-white/5">
            <div className="text-sm font-medium text-white">{selectedRequest?.investor?.name}</div>
            <div className="text-xs text-on-surface-variant">{selectedRequest?.investor?.headline}</div>
          </div>
          
          <div className="space-y-2">
            <label className="text-sm text-on-surface-variant font-medium">
              {actionType === 'accepted' ? "Pitch Report / Message" : "Reason for declining (Optional)"}
            </label>
            <textarea value={responseText} onChange={(e) => setResponseText(e.target.value)}
              className="w-full bg-surface-container-high border border-white/10 rounded-xl p-3 text-sm text-white focus:border-white/40 focus:outline-none min-h-[120px] resize-none"
              placeholder={actionType === 'accepted' ? "Attach your pitch report link or write a message to the investor..." : "Let the investor know why you are declining..."} />
          </div>
          
          <div className="flex justify-end gap-3 pt-4 border-t border-white/5">
            <button onClick={() => setShowModal(false)} className="px-4 py-2 text-sm text-on-surface-variant hover:text-white" disabled={submitting}>Cancel</button>
            <button
              onClick={handleSubmitResponse}
              disabled={submitting || (actionType === 'accepted' && !responseText.trim())}
              className={`px-6 py-2 rounded-xl text-sm font-semibold disabled:opacity-50 transition-all ${
                actionType === 'accepted' ? 'bg-emerald-500 text-black hover:bg-emerald-400' : 'bg-red-500 text-white hover:bg-red-400'
              }`}>
              {submitting ? "Sending..." : (actionType === 'accepted' ? "Send Report" : "Decline Request")}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
