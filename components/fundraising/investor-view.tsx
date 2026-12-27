"use client";

import { Icon } from "@/components/ui/icon";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Modal } from "@/components/shared/modal";
import { toast } from "@/components/shared/toast";
import { useLiveRefresh } from "@/hooks/use-live-refresh";
import { fundraisingService, friendlyDbError, type DataRoomRequest } from "@/lib/services/fundraising.service";
import {
  DOCUMENT_TYPES,
  INSTRUMENTS,
  ROUND_TYPES,
  formatMoney,
  investorReadiness,
  keyMetrics,
  labelFor,
  type StartupDocument,
  type StartupFundraising,
} from "@/lib/fundraising";

interface InvestorViewProps {
  startup: any;
  viewer: any | null;
  members: any[];
  /** Lets the page header show the raising badge once the profile loads. */
  onLoaded?: (f: StartupFundraising | null) => void;
}

export function ReadinessCard({ score, items }: ReturnType<typeof investorReadiness>) {
  const todo = items.filter((i) => !i.done);
  return (
    <section className="glass-panel p-6 rounded-2xl border border-white/15">
      <div className="flex items-center justify-between gap-4 mb-3">
        <h2 className="text-lg font-bold text-white">Investor readiness</h2>
        <span className={`text-2xl font-bold ${score >= 80 ? "text-white" : score >= 50 ? "text-white" : "text-on-surface-variant"}`}>
          {score}%
        </span>
      </div>
      <div className="h-2 rounded-full bg-white/5 overflow-hidden mb-4" aria-hidden="true">
        <div className="h-full bg-white transition-all" style={{ width: `${score}%` }} />
      </div>
      {todo.length === 0 ? (
        <p className="text-sm text-on-surface-variant">Your profile has everything investors look for first. Keep metrics fresh every month.</p>
      ) : (
        <ul className="space-y-2">
          {todo.slice(0, 5).map((i) => (
            <li key={i.key} className="flex items-center justify-between gap-3 text-sm">
              <span className="flex items-center gap-2 text-on-surface-variant">
                <Icon name="radio_button_unchecked" className="text-[16px]" />
                {i.label}
              </span>
              <Link href={i.href} className="text-xs text-white underline shrink-0">Add</Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function InvestorView({ startup, viewer, members, onLoaded }: InvestorViewProps) {
  const [loading, setLoading] = useState(true);
  const [fundraising, setFundraising] = useState<StartupFundraising | null>(null);
  const [documents, setDocuments] = useState<StartupDocument[]>([]);
  const [access, setAccess] = useState<{ status: string; expires_at: string | null } | null>(null);
  const [request, setRequest] = useState<DataRoomRequest | null>(null);
  const [showRequest, setShowRequest] = useState(false);
  const [requestMessage, setRequestMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [opening, setOpening] = useState<string | null>(null);

  // Counts up when something changes on the founder's side, to load again.
  const [version, setVersion] = useState(0);
  useLiveRefresh(() => setVersion((v) => v + 1));

  const isOwner = !!viewer && viewer.id === startup.owner_id;
  const isMember = isOwner || members.some((m: any) => (m.profile?.id || m.user_id) === viewer?.id);
  const isInvestor = viewer?.role === "investor";

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!viewer) {
        setLoading(false);
        return;
      }
      const [f, docs] = await Promise.all([
        fundraisingService.get(startup.id),
        fundraisingService.listDocuments(startup.id),
      ]);
      if (cancelled) return;
      setFundraising(f.data);
      setDocuments(docs.data);
      onLoaded?.(f.data);
      if (isInvestor) {
        const [a, r] = await Promise.all([
          fundraisingService.myAccess(startup.id),
          fundraisingService.myRequest(startup.id, viewer.id),
        ]);
        if (cancelled) return;
        setAccess(a.data);
        setRequest(r.data);
      }
      setLoading(false);
    })().catch((e) => {
      console.error(e);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startup.id, viewer?.id, version]);

  const openDoc = async (doc: StartupDocument) => {
    setOpening(doc.id);
    // Open the tab synchronously so pop-up blockers allow it, then point it at the signed URL.
    const win = window.open("", "_blank");
    if (win) win.opener = null;
    const { url, error } = await fundraisingService.openDocument(doc);
    setOpening(null);
    if (error || !url) {
      win?.close();
      toast.error("This document isn't available to you.");
      return;
    }
    if (win) win.location.href = url;
    else window.location.assign(url);
  };

  const sendRequest = async () => {
    if (!viewer || sending) return;
    setSending(true);
    const { data, error } = await fundraisingService.requestAccess(startup.id, viewer.id, requestMessage);
    setSending(false);
    if (error) {
      toast.error(friendlyDbError(error, "Couldn't send the request. Please try again."));
      return;
    }
    setRequest(data);
    setShowRequest(false);
    setRequestMessage("");
    toast.success("Request sent. The founder will be notified.");
  };

  const withdrawRequest = async () => {
    if (!request) return;
    const { error } = await fundraisingService.withdrawRequest(request.id);
    if (error) {
      toast.error("Couldn't withdraw the request.");
      return;
    }
    setRequest(null);
  };

  if (!viewer) {
    return (
      <section className="glass-panel p-8 rounded-2xl border border-white/10 text-center">
        <h2 className="text-lg font-bold text-white mb-2">Investor profile</h2>
        <p className="text-sm text-on-surface-variant mb-4">Sign in to see this startup&apos;s round, metrics and documents.</p>
        <Link href="/login" className="px-5 py-2 bg-primary text-on-primary rounded-xl text-sm font-semibold inline-block">Sign in</Link>
      </section>
    );
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <div className="w-8 h-8 border-2 border-white/20 border-t-white rounded-full animate-spin" />
      </div>
    );
  }

  const readiness = isOwner
    ? investorReadiness({ startup, fundraising, documents, teamSize: Math.max(members.length, startup.team_size || 1) })
    : null;
  const metrics = keyMetrics(fundraising);
  const f = fundraising;
  const investorDocs = documents.filter((d) => d.category === "investor_facing" || isMember);
  const deck = investorDocs.find((d) => d.document_type === "pitch_deck");
  const hasAccess = access?.status === "active";
  const progress = f?.ask_amount && f.committed_amount ? Math.min(100, Math.round((f.committed_amount / f.ask_amount) * 100)) : 0;

  return (
    <div className="space-y-6 animate-in fade-in">
      {readiness && <ReadinessCard {...readiness} />}

      {!f ? (
        <section className="glass-panel p-8 rounded-2xl border border-white/10 text-center">
          <Icon name="insights" className="text-[40px] text-on-surface-variant mb-3 block" />
          <h2 className="text-lg font-bold text-white mb-2">
            {isOwner ? "Make this profile investor-ready" : "No investor profile shared yet"}
          </h2>
          <p className="text-sm text-on-surface-variant mb-5 max-w-md mx-auto">
            {isOwner
              ? "Add your round, key metrics and pitch deck so investors can evaluate you without a first call."
              : isInvestor
              ? `${startup.name} hasn't published its round or metrics. You can still request a pitch.`
              : `${startup.name} shares its round and metrics with investors only.`}
          </p>
          {isOwner && (
            <Link href="/workspace/fundraising" className="px-5 py-2 bg-primary text-on-primary rounded-xl text-sm font-semibold inline-block">
              Set up investor profile
            </Link>
          )}
        </section>
      ) : (
        <>
          <section className="glass-panel p-6 rounded-2xl border border-white/10">
            <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 mb-4">
              <div>
                <div className="flex items-center gap-2 mb-2 flex-wrap">
                  {f.is_raising ? (
                    <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-graphite text-cloud">
                      Raising now
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-white/5 text-on-surface-variant border border-white/10">
                      Not raising right now
                    </span>
                  )}
                  {f.round_type && <span className="text-xs text-on-surface-variant">{labelFor(ROUND_TYPES, f.round_type)}</span>}
                  {f.instrument && <span className="text-xs text-on-surface-variant">{labelFor(INSTRUMENTS, f.instrument)}</span>}
                </div>
                {f.one_liner && <p className="text-base text-white font-medium max-w-2xl">{f.one_liner}</p>}
                <p className="text-xs text-on-surface-variant mt-2">
                  {[f.location, f.founded_year ? `Founded ${f.founded_year}` : null].filter(Boolean).join(", ")}
                  {isOwner && (
                    <span>
                      {f.location || f.founded_year ? ". " : ""}Visible to {f.visibility === "investors" ? "investors" : "all signed-in members"}, amounts only to investors you approve
                    </span>
                  )}
                </p>
              </div>
              {isOwner && (
                <Link href="/workspace/fundraising" className="px-4 py-2 rounded-xl text-sm font-semibold bg-white/5 text-white border border-white/10 hover:bg-white/10 shrink-0">
                  Edit
                </Link>
              )}
            </div>

            {f.is_raising && (f.ask_amount || f.min_ticket) && (
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                {f.ask_amount ? (
                  <div className="p-4 rounded-xl bg-white/[0.03] border border-white/5">
                    <div className="text-xs text-on-surface-variant mb-1">Raising</div>
                    <div className="text-xl font-bold text-white">{formatMoney(f.ask_amount, f.currency)}</div>
                  </div>
                ) : null}
                {f.committed_amount ? (
                  <div className="p-4 rounded-xl bg-white/[0.03] border border-white/5">
                    <div className="text-xs text-on-surface-variant mb-1">Committed</div>
                    <div className="text-xl font-bold text-white">{formatMoney(f.committed_amount, f.currency)}</div>
                    {progress > 0 && (
                      <div className="h-1.5 rounded-full bg-white/5 overflow-hidden mt-2" aria-label={`${progress}% committed`}>
                        <div className="h-full bg-white" style={{ width: `${progress}%` }} />
                      </div>
                    )}
                  </div>
                ) : null}
                {f.min_ticket ? (
                  <div className="p-4 rounded-xl bg-white/[0.03] border border-white/5">
                    <div className="text-xs text-on-surface-variant mb-1">Minimum ticket</div>
                    <div className="text-xl font-bold text-white">{formatMoney(f.min_ticket, f.currency)}</div>
                  </div>
                ) : null}
              </div>
            )}
          </section>

          {f.terms_visible === false && f.is_raising && (
            <section className="glass-panel p-6 rounded-2xl border border-white/10">
              <h2 className="text-lg font-bold text-white mb-2">Round details</h2>
              <p className="text-sm text-on-surface-variant max-w-2xl">
                {!isInvestor
                  ? "The founder shows the amount and terms only to investors they approve."
                  : request?.status === "pending"
                  ? "You asked for access. The amount and terms show here once the founder approves."
                  : request?.status === "declined"
                  ? "The founder isn't sharing the amount and terms right now."
                  : "The founder shows the amount and terms only to investors they approve. Ask for access below."}
              </p>
            </section>
          )}

          {metrics.length > 0 && (
            <section className="glass-panel p-6 rounded-2xl border border-white/10">
              <h2 className="text-lg font-bold text-white mb-4">Key metrics</h2>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                {metrics.map((m) => (
                  <div key={m.label} className="p-4 rounded-xl bg-white/[0.03] border border-white/5">
                    <div className="text-xs text-on-surface-variant mb-1">{m.label}</div>
                    <div className="text-lg font-bold text-white break-words">{m.value}</div>
                  </div>
                ))}
              </div>
              {f.updated_at && (
                <p className="text-xs text-on-surface-variant mt-3">
                  Reported by the founder, updated {new Date(f.updated_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                </p>
              )}
            </section>
          )}

          {(f.traction_summary || f.use_of_funds) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {f.traction_summary && (
                <section className="glass-panel p-6 rounded-2xl border border-white/10">
                  <h2 className="text-lg font-bold text-white mb-3">Traction</h2>
                  <p className="text-sm text-on-surface-variant whitespace-pre-wrap leading-relaxed">{f.traction_summary}</p>
                </section>
              )}
              {f.use_of_funds && (
                <section className="glass-panel p-6 rounded-2xl border border-white/10">
                  <h2 className="text-lg font-bold text-white mb-3">Use of funds</h2>
                  <p className="text-sm text-on-surface-variant whitespace-pre-wrap leading-relaxed">{f.use_of_funds}</p>
                </section>
              )}
            </div>
          )}

          {(f.team_highlights || members.length > 0) && (
            <section className="glass-panel p-6 rounded-2xl border border-white/10">
              <h2 className="text-lg font-bold text-white mb-3">Team</h2>
              {f.team_highlights && (
                <p className="text-sm text-on-surface-variant whitespace-pre-wrap leading-relaxed mb-4">{f.team_highlights}</p>
              )}
              {members.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {members.slice(0, 8).map((m: any) => (
                    <span key={m.id} className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-xs text-white">
                      {m.profile?.name || "Member"}
                      <span className="text-on-surface-variant first-letter:uppercase">, {m.role}</span>
                    </span>
                  ))}
                </div>
              )}
            </section>
          )}
        </>
      )}

      {/* Data room */}
      <section className="glass-panel p-6 rounded-2xl border border-white/10">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-lg font-bold text-white">Pitch deck & data room</h2>
            <p className="text-xs text-on-surface-variant mt-1">
              {isMember
                ? "Your team sees every document. Investors see investor documents once you share the room."
                : hasAccess
                ? `You have access${access?.expires_at ? ` until ${new Date(access.expires_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}` : ""}. Opening a file is shared with the founder.`
                : "Round details and documents open only for investors the founder has approved."}
            </p>
          </div>
          {isOwner && (
            <Link href="/workspace/data-room" className="px-4 py-2 rounded-xl text-sm font-semibold bg-white/5 text-white border border-white/10 hover:bg-white/10 shrink-0 text-center">
              Manage data room
            </Link>
          )}
          {isInvestor && !hasAccess && (
            request?.status === "pending" ? (
              <div className="flex items-center gap-2 shrink-0">
                <span className="px-3 py-2 rounded-xl text-xs font-semibold bg-sunshine text-graphite">Access requested</span>
                <button onClick={withdrawRequest} className="text-xs text-on-surface-variant hover:text-white underline">Withdraw</button>
              </div>
            ) : request?.status === "declined" ? (
              <span className="px-3 py-2 rounded-xl text-xs font-semibold bg-white/5 text-on-surface-variant border border-white/10 shrink-0">
                The founder isn&apos;t sharing the room right now
              </span>
            ) : (
              <button
                onClick={() => setShowRequest(true)}
                className="px-4 py-2 rounded-xl text-sm font-semibold bg-primary text-on-primary hover:bg-primary/90 shrink-0"
              >
                {access?.status === "expired" ? "Ask for access again" : "Request access"}
              </button>
            )
          )}
        </div>

        {investorDocs.length > 0 ? (
          <ul className="divide-y divide-white/5">
            {(deck ? [deck, ...investorDocs.filter((d) => d.id !== deck.id)] : investorDocs).map((doc) => (
              <li key={doc.id} className="py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <Icon name={doc.document_type === "pitch_deck" ? "slideshow" : "description"} className="text-on-surface-variant" />
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-white truncate">{doc.name}</div>
                    <div className="text-xs text-on-surface-variant">
                      {labelFor(DOCUMENT_TYPES, doc.document_type)}
                      {isMember && doc.category === "internal" && ", Internal"}
                      {doc.is_public && ", Visible to signed-in members"}
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => openDoc(doc)}
                  disabled={opening === doc.id}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-white/5 text-white border border-white/10 hover:bg-white/10 disabled:opacity-50 shrink-0"
                >
                  {opening === doc.id ? "Opening..." : "Open"}
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-on-surface-variant">
            {isOwner
              ? "No documents yet. Upload your pitch deck to start."
              : isInvestor && !hasAccess
              ? "Request access to see the round details, pitch deck and investor documents."
              : "No documents shared yet."}
          </p>
        )}
      </section>

      <Modal open={showRequest} onClose={() => setShowRequest(false)} title={`Request access to ${startup.name}'s data room`} size="lg">
        <div className="space-y-4">
          <p className="text-sm text-on-surface-variant">
            The founder decides who sees their round details and investor documents. Tell them briefly who you are and what you&apos;d like to review.
          </p>
          <textarea
            value={requestMessage}
            onChange={(e) => setRequestMessage(e.target.value)}
            maxLength={1000}
            aria-label="Message to the founder"
            className="w-full bg-surface-container-high border border-white/10 rounded-xl p-3 text-sm text-white focus:border-white/40 focus:outline-none min-h-[120px] resize-none"
            placeholder="I invest in early-stage SaaS in India and would like to review your deck and financial summary..."
          />
          <div className="flex justify-end gap-3 pt-4 border-t border-white/5">
            <button onClick={() => setShowRequest(false)} className="px-4 py-2 text-sm text-on-surface-variant hover:text-white">Cancel</button>
            <button
              onClick={sendRequest}
              disabled={sending}
              className="px-6 py-2 bg-primary text-on-primary rounded-xl text-sm font-semibold hover:bg-primary/90 disabled:opacity-50"
            >
              {sending ? "Sending..." : "Send request"}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
