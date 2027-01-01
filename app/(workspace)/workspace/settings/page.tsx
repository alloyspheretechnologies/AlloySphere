"use client";

import { stageName } from "@/lib/stage";
import { AppHeader } from "@/components/layout/app-header";
import { useEffect, useState } from "react";
import Link from "next/link";
import { profileService } from "@/lib/services/profile.service";
import { startupService } from "@/lib/services/startup.service";
import { workflowService } from "@/lib/services/workflow.service";
import { toast } from "@/components/shared/toast";
import { FounderNames } from "@/components/startup/founder-names";
import { StartupNameHint } from "@/components/startup/startup-name-hint";
import { cleanFounders } from "@/lib/startup/founders";
import { StartupImages } from "@/components/startup/startup-images";
import { DeleteStartup } from "@/components/startup/delete-startup";
import { cleanLink, LINK_HELP } from "@/lib/links";
import { refreshPublicPage } from "@/lib/startup/public-update";
import { VerificationForm } from "@/components/trust/verification-form";

export default function WorkspaceSettingsPage() {
  const [startup, setStartup] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState("");
  const [founder, setFounder] = useState("");
  const [cofounders, setCofounders] = useState<string[]>([]);
  const [industry, setIndustry] = useState("");
  const [stage, setStage] = useState("");
  const [visibility, setVisibility] = useState("public");
  const [description, setDescription] = useState("");
  const [website, setWebsite] = useState("");
  const [isOwner, setIsOwner] = useState(false);

  const loadData = async () => {
    try {
      const { data: prof } = await profileService.getCurrentProfile();
      if (!prof) return;

      const { startup: myStartup, memberRole } = await workflowService.getWorkspaceContext(prof.id);
      // Only the owner and admins can edit the startup (RLS enforces the same rule).
      if (myStartup && (memberRole === "owner" || memberRole === "admin")) {
        setStartup(myStartup);
        setName(myStartup.name || "");
        // Nothing saved yet: suggest the owner's own name, which is saved only with "Save changes".
        setFounder(myStartup.founder_name || (memberRole === "owner" ? prof.name || "" : ""));
        setCofounders(myStartup.cofounder_names || []);
        setIndustry(myStartup.industry || "");
        setStage(myStartup.stage || "");
        setVisibility(myStartup.visibility || "public");
        setDescription(myStartup.description || "");
        setWebsite(myStartup.website || "");
        setIsOwner(memberRole === "owner");
      }
    } catch (e) {
      console.error(e);
      toast.error("Unable to load workspace settings.");
    } finally { setLoading(false); }
  };

  useEffect(() => { loadData(); }, []);

  const handleSave = async () => {
    if (!startup || saving) return;
    if (!name.trim()) {
      toast.error("Your startup needs a name.");
      return;
    }
    const site = cleanLink(website);
    if (site === undefined) {
      toast.error(`Website: ${LINK_HELP}`);
      return;
    }
    setSaving(true);
    try {
      const { error } = await startupService.updateStartup(startup.id, {
        name: name.trim(), ...cleanFounders(founder, cofounders), industry, stage: stage as any, visibility: visibility as any, description, website: site
      });
      if (error) {
        toast.error("Failed to save workspace settings.");
        return;
      }
      toast.success("Workspace settings updated.");
      void refreshPublicPage(startup.slug);
      await loadData();
    } catch (e) {
      console.error(e);
      toast.error("Failed to save workspace settings.");
    } finally { setSaving(false); }
  };

  if (loading) return <div className="flex items-center justify-center py-20"><div className="w-8 h-8 border-2 border-white/20 border-t-white rounded-full animate-spin" /></div>;

  if (!startup) {
    return (
      <div className="w-full max-w-[700px] mx-auto glass-panel p-8 rounded-2xl border border-white/10 text-center">
        <h1 className="text-xl font-bold text-white mb-2">Workspace settings</h1>
        <p className="text-sm text-on-surface-variant">Only the startup owner and admins can change these settings.</p>
      </div>
    );
  }

  return (
    <div className="w-full max-w-[800px] animate-in fade-in pb-12">
      <AppHeader title="Workspace settings" lead="Your startup's profile and preferences." art="settings" />

      <div className="glass-panel p-5 sm:p-8 rounded-2xl border border-white/10 mb-6">
        <StartupImages startup={startup} onChange={(change) => setStartup((prev: any) => ({ ...prev, ...change }))} />
      </div>

      <div className="glass-panel p-5 sm:p-8 rounded-2xl border border-white/10 space-y-8">
        <div>
          <h2 className="text-lg font-bold text-white mb-6">Startup profile</h2>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2 md:col-span-2">
              <label htmlFor="ws-name" className="text-sm text-on-surface-variant font-medium">Startup name</label>
              <input id="ws-name" type="text" value={name} onChange={(e) => setName(e.target.value)} aria-describedby="ws-name-hint"
                className="w-full bg-surface-container-high border border-white/10 rounded-xl p-3 text-sm text-white focus:outline-none" />
              <StartupNameHint id="ws-name-hint" startupName={name} founder={founder} />
            </div>
            <div className="md:col-span-2">
              <FounderNames
                founder={founder}
                cofounders={cofounders}
                onFounder={setFounder}
                onCofounders={setCofounders}
                inputClassName="w-full bg-surface-container-high border border-white/10 rounded-xl p-3 text-sm text-white focus:outline-none"
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="ws-industry" className="text-sm text-on-surface-variant font-medium">Industry</label>
              <input id="ws-industry" type="text" value={industry} onChange={(e) => setIndustry(e.target.value)}
                className="w-full bg-surface-container-high border border-white/10 rounded-xl p-3 text-sm text-white focus:outline-none" />
            </div>
            <div className="space-y-2">
              <label htmlFor="ws-stage" className="text-sm text-on-surface-variant font-medium">Stage</label>
              <select id="ws-stage" value={stage} onChange={(e) => setStage(e.target.value)}
                className="w-full bg-surface-container-high border border-white/10 rounded-xl p-3 text-sm text-white focus:outline-none appearance-none">
                {["idea", "mvp", "seed", "series_a", "series_b", "growth"].map(s => <option key={s} value={s} >{stageName(s)}</option>)}
              </select>
            </div>
            <div className="space-y-2">
              <label htmlFor="ws-visibility" className="text-sm text-on-surface-variant font-medium">Visibility</label>
              <select id="ws-visibility" value={visibility} onChange={(e) => setVisibility(e.target.value)}
                className="w-full bg-surface-container-high border border-white/10 rounded-xl p-3 text-sm text-white focus:outline-none appearance-none">
                <option value="public">Public (Discoverable)</option>
                <option value="private">Private (Members Only)</option>
                <option value="invite_only">Invite only</option>
              </select>
            </div>
            <div className="space-y-2 md:col-span-2">
              <label htmlFor="ws-website" className="text-sm text-on-surface-variant font-medium">Website (optional)</label>
              <input id="ws-website" type="url" value={website} onChange={(e) => setWebsite(e.target.value)} maxLength={300} placeholder="https://yourstartup.in"
                className="w-full bg-surface-container-high border border-white/10 rounded-xl p-3 text-sm text-white focus:outline-none" />
            </div>
            <div className="space-y-2 md:col-span-2">
              <label htmlFor="ws-description" className="text-sm text-on-surface-variant font-medium">Description</label>
              <textarea id="ws-description" value={description} onChange={(e) => setDescription(e.target.value)}
                className="w-full bg-surface-container-high border border-white/10 rounded-xl p-3 text-sm text-white focus:outline-none min-h-[100px] resize-none" />
            </div>
          </div>
        </div>

        <div className="pt-6 border-t border-white/10 flex justify-end">
          <button type="button" onClick={handleSave} disabled={saving}
            className="w-full sm:w-auto px-8 py-3 bg-primary text-on-primary rounded-xl text-sm font-bold hover:bg-primary/90 transition-all disabled:opacity-50 btn-glow">
            {saving ? "Saving..." : "Save changes"}
          </button>
        </div>

        <VerificationForm startupId={startup.id} defaultWebsite={startup.website} />
      </div>

      {isOwner && (
        <p className="mt-6 text-sm text-on-surface-variant">
          Building something else too?{" "}
          <Link href="/startup/create" className="inline-flex min-h-11 items-center font-semibold text-white underline underline-offset-4">
            Add another startup
          </Link>
        </p>
      )}

      {isOwner && <DeleteStartup slug={startup.slug} name={startup.name} />}
    </div>
  );
}
