"use client";

import { Icon } from "@/components/ui/icon";
import { AppHeader } from "@/components/layout/app-header";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { profileService } from "@/lib/services/profile.service";
import { workflowService } from "@/lib/services/workflow.service";
import {
  fundraisingService,
  type DataRoomAccessRow,
  type DataRoomActivityRow,
  type DataRoomRequest,
} from "@/lib/services/fundraising.service";
import { toast } from "@/components/shared/toast";
import { useLiveRefresh } from "@/hooks/use-live-refresh";
import { Modal } from "@/components/shared/modal";
import { ProfileLink } from "@/components/shared/profile-link";
import { DATA_ROOM_UPLOAD, DOCUMENT_TYPES, labelFor, type StartupDocument } from "@/lib/fundraising";

const EXPIRY_OPTIONS = [
  { value: "30", label: "30 days" },
  { value: "90", label: "90 days" },
  { value: "none", label: "Until I revoke it" },
];

const inputCls =
  "w-full bg-surface-container-high border border-white/10 rounded-xl p-3 text-sm text-white focus:border-white/40 focus:outline-none";

function formatSize(bytes: number | null) {
  if (!bytes) return "";
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export default function DataRoomPage() {
  const [loading, setLoading] = useState(true);
  const [startup, setStartup] = useState<any>(null);
  const [role, setRole] = useState<string | null>(null);
  const [documents, setDocuments] = useState<StartupDocument[]>([]);
  const [requests, setRequests] = useState<DataRoomRequest[]>([]);
  const [access, setAccess] = useState<DataRoomAccessRow[]>([]);
  const [activity, setActivity] = useState<DataRoomActivityRow[]>([]);

  // Upload form
  const [showUpload, setShowUpload] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [docName, setDocName] = useState("");
  const [docType, setDocType] = useState("pitch_deck");
  const [category, setCategory] = useState<"investor_facing" | "internal">("investor_facing");
  const [isPublic, setIsPublic] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  // Approve modal
  const [approving, setApproving] = useState<DataRoomRequest | null>(null);
  const [expiry, setExpiry] = useState("30");
  const [busy, setBusy] = useState(false);

  const isOwner = role === "owner";
  const canManageDocs = role === "owner" || role === "admin";

  const load = async (s = startup, r = role) => {
    if (!s) return;
    const [docs, reqs] = await Promise.all([
      fundraisingService.listDocuments(s.id),
      fundraisingService.listRequests(s.id),
    ]);
    setDocuments(docs.data);
    setRequests(reqs.data);
    if (r === "owner") {
      const [acc, act] = await Promise.all([fundraisingService.listAccess(s.id), fundraisingService.listActivity(s.id, 30)]);
      setAccess(acc.data);
      setActivity(act.data);
    }
  };

  useEffect(() => {
    (async () => {
      try {
        const { data: prof } = await profileService.getCurrentProfile();
        if (!prof) return;
        const { startup: s, memberRole } = await workflowService.getWorkspaceContext(prof.id);
        setStartup(s);
        setRole(memberRole);
        if (s) await load(s, memberRole);
      } catch (e) {
        console.error(e);
        toast.error("Couldn't load the data room.");
      } finally {
        setLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useLiveRefresh(() => load());

  const resetUpload = () => {
    setFile(null);
    setDocName("");
    setDocType("pitch_deck");
    setCategory("investor_facing");
    setIsPublic(false);
    if (fileInput.current) fileInput.current.value = "";
  };

  const handleUpload = async () => {
    if (!file || !startup || uploading) return;
    setUploading(true);
    const { error } = await fundraisingService.uploadDocument({
      startupId: startup.id,
      file,
      name: docName || file.name.replace(/\.[^.]+$/, ""),
      documentType: docType,
      category,
      isPublic,
    });
    setUploading(false);
    if (error) {
      toast.error((error as any).message?.includes("row-level security") ? "You don't have permission to upload here." : (error as any).message || "Upload failed.");
      return;
    }
    toast.success("Document uploaded.");
    setShowUpload(false);
    resetUpload();
    await load();
  };

  const toggleShare = async (doc: StartupDocument) => {
    const { error } = await fundraisingService.updateDocument(doc.id, { is_public: !doc.is_public });
    if (error) {
      toast.error("Couldn't update sharing.");
      return;
    }
    setDocuments((prev) => prev.map((d) => (d.id === doc.id ? { ...d, is_public: !doc.is_public } : d)));
  };

  const changeCategory = async (doc: StartupDocument, next: "investor_facing" | "internal") => {
    const { error } = await fundraisingService.updateDocument(doc.id, { category: next });
    if (error) {
      toast.error("Couldn't move the document.");
      return;
    }
    setDocuments((prev) => prev.map((d) => (d.id === doc.id ? { ...d, category: next, is_public: next === "internal" ? false : d.is_public } : d)));
  };

  const removeDoc = async (doc: StartupDocument) => {
    if (!confirm(`Delete "${doc.name}"? Investors with access will no longer see it.`)) return;
    const { error } = await fundraisingService.deleteDocument(doc);
    if (error) {
      toast.error("Couldn't delete the document.");
      return;
    }
    setDocuments((prev) => prev.filter((d) => d.id !== doc.id));
    toast.success("Document deleted.");
  };

  const openDoc = async (doc: StartupDocument) => {
    const win = window.open("", "_blank");
    if (win) win.opener = null;
    const { url } = await fundraisingService.openDocument(doc);
    if (!url) {
      win?.close();
      toast.error("Couldn't open the file.");
      return;
    }
    if (win) win.location.href = url;
    else window.location.assign(url);
  };

  const approve = async () => {
    if (!approving || !startup || busy) return;
    setBusy(true);
    const { error } = await fundraisingService.grantAccess(startup.id, approving.investor_id, expiry === "none" ? null : Number(expiry));
    setBusy(false);
    if (error) {
      toast.error(error.message || "Couldn't share the data room.");
      return;
    }
    toast.success(`Shared with ${approving.investor?.name || "the investor"}.`);
    setApproving(null);
    await load();
  };

  const decline = async (req: DataRoomRequest) => {
    if (!confirm(`Decline ${req.investor?.name || "this investor"}'s request?`)) return;
    const { error } = await fundraisingService.declineRequest(req.id);
    if (error) {
      toast.error("Couldn't decline the request.");
      return;
    }
    await load();
  };

  const revoke = async (row: DataRoomAccessRow) => {
    if (!confirm(`Revoke ${row.investor_name}'s access? They will no longer be able to open your documents.`)) return;
    const { error } = await fundraisingService.revokeAccess(row.access_id);
    if (error) {
      toast.error("Couldn't revoke access.");
      return;
    }
    toast.success("Access revoked.");
    await load();
  };

  const renew = async (row: DataRoomAccessRow) => {
    if (!startup) return;
    const { error } = await fundraisingService.grantAccess(startup.id, row.investor_profile_id, 30);
    if (error) {
      toast.error("Couldn't renew access.");
      return;
    }
    toast.success("Access renewed for 30 days.");
    await load();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-8 h-8 border-2 border-white/20 border-t-white rounded-full animate-spin" />
      </div>
    );
  }

  if (!startup) {
    return (
      <div className="w-full max-w-[700px] mx-auto glass-panel p-8 rounded-2xl border border-white/10 text-center">
        <h1 className="text-xl font-bold text-white mb-2">Data room</h1>
        <p className="text-sm text-on-surface-variant mb-4">Create your startup first, then upload your pitch deck and documents.</p>
        <Link href="/startup/create" className="px-5 py-2 bg-primary text-on-primary rounded-xl text-sm font-semibold inline-block">Create startup</Link>
      </div>
    );
  }

  const pending = requests.filter((r) => r.status === "pending");
  const investorDocs = documents.filter((d) => d.category === "investor_facing");
  const internalDocs = documents.filter((d) => d.category === "internal");

  const docList = (list: StartupDocument[], empty: string) =>
    list.length === 0 ? (
      <p className="text-sm text-on-surface-variant py-2">{empty}</p>
    ) : (
      <ul className="divide-y divide-white/5">
        {list.map((doc) => (
          <li key={doc.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <Icon name={doc.document_type === "pitch_deck" ? "slideshow" : "description"} className="text-on-surface-variant" />
              <div className="min-w-0">
                <button onClick={() => openDoc(doc)} className="text-sm font-medium text-white truncate hover:underline text-left block max-w-full">
                  {doc.name}
                </button>
                <div className="text-xs text-on-surface-variant">
                  {labelFor(DOCUMENT_TYPES, doc.document_type)}, {formatSize(doc.file_size)}, {new Date(doc.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                  {doc.is_public && <span className="text-white">, Visible to all signed-in members</span>}
                </div>
              </div>
            </div>
            {canManageDocs && (
              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                {doc.category === "investor_facing" && (
                  <button
                    onClick={() => toggleShare(doc)}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-white/5 text-white border border-white/10 hover:bg-white/10"
                    title={doc.is_public ? "Only approved investors will see it" : "Every signed-in member will see it on your profile"}
                  >
                    {doc.is_public ? "Limit to approved investors" : "Show to all signed-in"}
                  </button>
                )}
                <button
                  onClick={() => changeCategory(doc, doc.category === "internal" ? "investor_facing" : "internal")}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-white/5 text-white border border-white/10 hover:bg-white/10"
                >
                  {doc.category === "internal" ? "Move to investor docs" : "Make internal"}
                </button>
                <button onClick={() => removeDoc(doc)} aria-label={`Delete ${doc.name}`} className="p-1.5 text-red-400 hover:bg-red-500/10 rounded-lg">
                  <Icon name="delete" className="text-[18px]" />
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
    );

  return (
    <div className="w-full animate-in fade-in pb-12 space-y-6">
      <AppHeader
        title="Data room"
        lead={<>Your pitch deck and diligence documents. Your round amount and investor documents open only for investors you approve; internal documents stay with your team.</>}
        art="folder"
        className=""
      >
        {canManageDocs && (
          <button onClick={() => setShowUpload(true)} className="px-5 py-2.5 bg-primary text-on-primary rounded-xl text-sm font-semibold hover:bg-primary/90">
            Upload document
          </button>
        )}
      </AppHeader>

      {isOwner && pending.length > 0 && (
        <section className="glass-panel p-6 rounded-2xl border border-white/15">
          <h2 className="text-lg font-bold text-white mb-4">Access requests ({pending.length})</h2>
          <ul className="space-y-3">
            {pending.map((req) => (
              <li key={req.id} className="p-4 rounded-xl bg-white/[0.03] border border-white/5 flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="min-w-0">
                  <ProfileLink profileId={req.investor_id} role="investor" className="text-sm font-semibold text-white hover:underline">
                    {req.investor?.name || "Investor"}
                  </ProfileLink>
                  <div className="text-xs text-on-surface-variant">{req.investor?.headline || "Investor"}, {new Date(req.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</div>
                  {req.message && <p className="text-sm text-on-surface mt-2 whitespace-pre-wrap">&ldquo;{req.message}&rdquo;</p>}
                </div>
                <div className="flex gap-2 shrink-0">
                  <button onClick={() => decline(req)} className="px-4 py-1.5 text-xs font-semibold rounded-lg border border-red-500/30 text-red-400 hover:bg-red-500/10">
                    Decline
                  </button>
                  <button
                    onClick={() => {
                      setExpiry("30");
                      setApproving(req);
                    }}
                    className="px-4 py-1.5 text-xs font-semibold rounded-lg bg-primary text-on-primary hover:bg-primary/90"
                  >
                    Share data room
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="glass-panel p-6 rounded-2xl border border-white/10">
        <h2 className="text-lg font-bold text-white mb-1">Investor documents</h2>
        <p className="text-xs text-on-surface-variant mb-3">Pitch deck, one-pager, financial summary and anything else you would send after a first call.</p>
        {docList(investorDocs, "No investor documents yet. Start with your pitch deck.")}
      </section>

      <section className="glass-panel p-6 rounded-2xl border border-white/10">
        <h2 className="text-lg font-bold text-white mb-1">Internal documents</h2>
        <p className="text-xs text-on-surface-variant mb-3">Visible to your team only, never to investors.</p>
        {docList(internalDocs, "No internal documents.")}
      </section>

      {isOwner && (
        <section className="glass-panel p-6 rounded-2xl border border-white/10">
          <h2 className="text-lg font-bold text-white mb-1">Who has access</h2>
          <p className="text-xs text-on-surface-variant mb-3">
            Approve requests above, or share when you accept an investor&apos;s pitch request.
          </p>
          {access.length === 0 ? (
            <p className="text-sm text-on-surface-variant py-2">No investors have access yet.</p>
          ) : (
            <ul className="divide-y divide-white/5">
              {access.map((row) => (
                <li key={row.access_id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <ProfileLink profileId={row.investor_profile_id} role="investor" className="text-sm font-semibold text-white hover:underline">
                      {row.investor_name}
                    </ProfileLink>
                    <div className="text-xs text-on-surface-variant">
                      <span className={row.status === "active" ? "text-white" : row.status === "expired" ? "text-white" : "text-red-400"}>
                        {row.status === "active" ? "Active" : row.status === "expired" ? "Expired" : "Revoked"}
                      </span>
                      {row.status === "active" && (row.expires_at ? ` until ${new Date(row.expires_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}` : ", no end date")}
                      {", "}
                      {Number(row.views) > 0
                        ? `${row.views} file ${Number(row.views) === 1 ? "open" : "opens"}, last ${new Date(row.last_viewed_at!).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}`
                        : "Not opened yet"}
                    </div>
                  </div>
                  <div className="flex gap-2 shrink-0">
                    {row.status !== "active" ? (
                      <button onClick={() => renew(row)} className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-white/5 text-white border border-white/10 hover:bg-white/10">
                        Share again (30 days)
                      </button>
                    ) : (
                      <button onClick={() => revoke(row)} className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-red-500/30 text-red-400 hover:bg-red-500/10">
                        Revoke
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {isOwner && (
        <section className="glass-panel p-6 rounded-2xl border border-white/10">
          <h2 className="text-lg font-bold text-white mb-3">Recent activity</h2>
          {activity.length === 0 ? (
            <p className="text-sm text-on-surface-variant">No activity yet. You will see here when someone opens a document.</p>
          ) : (
            <ul className="space-y-2">
              {activity.map((a) => (
                <li key={a.id} className="text-sm text-on-surface-variant flex justify-between gap-3">
                  <span className="min-w-0 truncate">
                    <span className="text-white">{a.viewer_name || "Someone"}</span> {a.action === "upload" ? "uploaded" : a.action === "download" ? "downloaded" : "opened"}{" "}
                    <span className="text-white">{a.document_name}</span>
                  </span>
                  <span className="text-xs shrink-0">{new Date(a.created_at).toLocaleString()}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <Modal
        open={showUpload}
        onClose={() => {
          setShowUpload(false);
          resetUpload();
        }}
        title="Upload a document"
        size="lg"
      >
        <div className="space-y-4">
          <div className="space-y-2">
            <label htmlFor="dr-file" className="text-sm text-on-surface-variant font-medium">File</label>
            <input
              id="dr-file"
              ref={fileInput}
              type="file"
              accept={DATA_ROOM_UPLOAD.types.join(",")}
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="block w-full text-sm text-on-surface-variant file:mr-3 file:px-4 file:py-2 file:rounded-lg file:border-0 file:bg-white/10 file:text-white"
            />
            <p className="text-xs text-on-surface-variant">{DATA_ROOM_UPLOAD.label}, up to 20 MB.</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label htmlFor="dr-name" className="text-sm text-on-surface-variant font-medium">Name</label>
              <input id="dr-name" maxLength={140} value={docName} onChange={(e) => setDocName(e.target.value)} className={inputCls} placeholder={file?.name || "Seed deck, Dec 2026"} />
            </div>
            <div className="space-y-2">
              <label htmlFor="dr-type" className="text-sm text-on-surface-variant font-medium">Type</label>
              <select id="dr-type" value={docType} onChange={(e) => setDocType(e.target.value)} className={`${inputCls} appearance-none`}>
                {DOCUMENT_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </div>
          </div>
          <fieldset className="space-y-2">
            <legend className="text-sm text-on-surface-variant font-medium mb-1">Who can open it</legend>
            <label className="flex items-start gap-3 text-sm text-white cursor-pointer">
              <input type="radio" name="dr-cat" checked={category === "investor_facing" && !isPublic} onChange={() => { setCategory("investor_facing"); setIsPublic(false); }} className="mt-1" />
              <span>Investors I approve <span className="text-on-surface-variant">(recommended)</span></span>
            </label>
            <label className="flex items-start gap-3 text-sm text-white cursor-pointer">
              <input type="radio" name="dr-cat" checked={category === "investor_facing" && isPublic} onChange={() => { setCategory("investor_facing"); setIsPublic(true); }} className="mt-1" />
              <span>Every signed-in member <span className="text-on-surface-variant">(good for a short teaser deck)</span></span>
            </label>
            <label className="flex items-start gap-3 text-sm text-white cursor-pointer">
              <input type="radio" name="dr-cat" checked={category === "internal"} onChange={() => { setCategory("internal"); setIsPublic(false); }} className="mt-1" />
              <span>My team only</span>
            </label>
          </fieldset>
          <div className="flex justify-end gap-3 pt-4 border-t border-white/5">
            <button onClick={() => { setShowUpload(false); resetUpload(); }} className="px-4 py-2 text-sm text-on-surface-variant hover:text-white">Cancel</button>
            <button onClick={handleUpload} disabled={!file || uploading} className="px-6 py-2 bg-primary text-on-primary rounded-xl text-sm font-semibold hover:bg-primary/90 disabled:opacity-50">
              {uploading ? "Uploading..." : "Upload"}
            </button>
          </div>
        </div>
      </Modal>

      <Modal open={!!approving} onClose={() => setApproving(null)} title={`Share your data room with ${approving?.investor?.name || "this investor"}`}>
        <div className="space-y-4">
          <p className="text-sm text-on-surface-variant">
            They will see your round amount and terms, and be able to open your {investorDocs.length} investor document{investorDocs.length === 1 ? "" : "s"}. Internal documents stay private. You will see each time they open a file, including when they read it with an AI app they connected.
          </p>
          <div className="space-y-2">
            <label htmlFor="dr-expiry" className="text-sm text-on-surface-variant font-medium">Access lasts</label>
            <select id="dr-expiry" value={expiry} onChange={(e) => setExpiry(e.target.value)} className={`${inputCls} appearance-none`}>
              {EXPIRY_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>
          <div className="flex justify-end gap-3 pt-4 border-t border-white/5">
            <button onClick={() => setApproving(null)} className="px-4 py-2 text-sm text-on-surface-variant hover:text-white">Cancel</button>
            <button onClick={approve} disabled={busy} className="px-6 py-2 bg-primary text-on-primary rounded-xl text-sm font-semibold hover:bg-primary/90 disabled:opacity-50">
              {busy ? "Sharing..." : "Share"}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
