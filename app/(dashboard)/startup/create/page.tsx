"use client";

import { Icon } from "@/components/ui/icon";
import { AppHeader } from "@/components/layout/app-header";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { startupService } from "@/lib/services/startup.service";
import { chooseStartup } from "@/lib/services/workflow.service";
import { useAuthStore } from "@/lib/store/useAuthStore";
import { FounderNames } from "@/components/startup/founder-names";
import { StartupNameHint } from "@/components/startup/startup-name-hint";
import { cleanFounders } from "@/lib/startup/founders";

const INDUSTRIES = [
  "AI / Machine Learning", "SaaS", "Fintech", "HealthTech", "EdTech",
  "E-Commerce", "CleanTech", "Web3 / Blockchain", "Developer Tools",
  "Social / Community", "Marketplace", "Enterprise", "Gaming", "IoT", "Other"
];

const STAGES = [
  { value: "idea", label: "Idea stage" },
  { value: "mvp", label: "MVP / Prototype" },
  { value: "seed", label: "Pre-seed or seed" },
  { value: "series_a", label: "Series A" },
  { value: "series_b", label: "Series B+" },
  { value: "growth", label: "Growth stage" },
];

export default function CreateStartupPage() {
  const router = useRouter();
  const { profileId, user } = useAuthStore();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [startupName, setStartupName] = useState("");
  // Their account name until they change it.
  const [typedFounder, setFounder] = useState<string | null>(null);
  const founder = typedFounder ?? (user?.user_metadata?.full_name || user?.user_metadata?.name || "");
  const [cofounders, setCofounders] = useState<string[]>([]);
  const [industry, setIndustry] = useState(INDUSTRIES[0]);
  const [stage, setStage] = useState<string>("idea");
  const [description, setDescription] = useState("");

  const handleCreate = async () => {
    if (!startupName.trim()) return;
    setError(null);

    if (!profileId) {
      setError("Your profile hasn't loaded yet. Please refresh and try again.");
      return;
    }

    setSaving(true);

    try {
      const slug = startupName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      
      const { data, error: dbError } = await startupService.createStartup({
        owner_id: profileId,
        name: startupName.trim(),
        ...cleanFounders(founder, cofounders),
        slug,
        industry,
        stage: stage as any,
        description: description || null,
        website: null,
        logo_url: null,
        cover_image: null,
        status: "active",
        visibility: "public",
      });

      if (dbError) throw dbError;
      if (!data) throw new Error("Startup creation failed — no data returned. This may be a permissions issue.");
      
      chooseStartup(data.id);
      // Redirect to the newly created startup dashboard
      router.push(`/startup/${data.slug}`);
    } catch (e: any) {
      console.error("Startup creation error:", e);
      setError(e?.message || "Failed to create startup. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const canProceed = () => startupName.trim().length > 0;

  return (
    <div className="w-full max-w-3xl animate-in fade-in pb-12">
      <AppHeader
        title="Launch your startup"
        lead="A few details to create your startup page and workspace. You can change all of it later."
        art="startup"
      />
      <div className="glass-panel p-5 sm:p-8 md:p-10 rounded-3xl border border-white/10">

        {error && (
          <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-sm text-red-400 font-medium flex items-center gap-3">
            <Icon name="error" className="text-[20px]" />
            {error}
          </div>
        )}

        <div className="space-y-6">
          <div className="space-y-2">
            <label htmlFor="create-name" className="text-sm text-on-surface-variant font-medium">Startup name *</label>
            <input id="create-name"
              type="text"
              value={startupName}
              onChange={(e) => setStartupName(e.target.value)}
              className="w-full bg-surface-container-high border border-white/10 rounded-xl p-4 text-sm text-white focus:border-white/40 focus:outline-none transition-colors"
              placeholder="e.g. AlloySphere"
              aria-describedby="create-name-hint"
            />
            <StartupNameHint id="create-name-hint" startupName={startupName} founder={founder} />
          </div>

          <FounderNames
            founder={founder}
            cofounders={cofounders}
            onFounder={setFounder}
            onCofounders={setCofounders}
            inputClassName="w-full bg-surface-container-high border border-white/10 rounded-xl p-4 text-sm text-white focus:border-white/40 focus:outline-none transition-colors"
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <label className="text-sm text-on-surface-variant font-medium">Industry</label>
              <select
                value={industry}
                onChange={(e) => setIndustry(e.target.value)}
                className="w-full bg-surface-container-high border border-white/10 rounded-xl p-4 text-sm text-white focus:border-white/40 focus:outline-none appearance-none transition-colors"
              >
                {INDUSTRIES.map((ind) => (
                  <option key={ind} value={ind}>{ind}</option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <label className="text-sm text-on-surface-variant font-medium">Stage</label>
              <select
                value={stage}
                onChange={(e) => setStage(e.target.value)}
                className="w-full bg-surface-container-high border border-white/10 rounded-xl p-4 text-sm text-white focus:border-white/40 focus:outline-none appearance-none transition-colors"
              >
                {STAGES.map((s) => (
                  <option key={s.value} value={s.value}>{s.label}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-sm text-on-surface-variant font-medium">Description</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full bg-surface-container-high border border-white/10 rounded-xl p-4 text-sm text-white focus:border-white/40 focus:outline-none min-h-[120px] resize-none transition-colors"
              placeholder="Describe what your startup does, the problem it solves, and your unique approach..."
            />
          </div>

          <div className="pt-6 border-t border-white/10 flex justify-end gap-4">
            <button
              onClick={() => router.push("/home")}
              className="px-6 py-3 rounded-xl text-sm font-semibold text-on-surface-variant hover:text-white transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleCreate}
              disabled={!canProceed() || saving}
              className="px-8 py-3 bg-primary text-on-primary rounded-xl text-sm font-semibold hover:bg-primary/90 disabled:opacity-50 transition-all flex items-center gap-2"
            >
              {saving ? (
                <>
                  <span className="w-4 h-4 border-2 border-black/30 border-t-black rounded-full animate-spin" />
                  Creating...
                </>
              ) : (
                <>Launch Startup <Icon name="rocket_launch" className="text-[18px]" /></>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
