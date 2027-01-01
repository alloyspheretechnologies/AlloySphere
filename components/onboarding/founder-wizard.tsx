"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { profileService } from "@/lib/services/profile.service";
import { startupService } from "@/lib/services/startup.service";
import { useAuthStore } from "@/lib/store/useAuthStore";
import { toast } from "@/components/shared/toast";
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

export default function FounderWizard() {
  const [step, setStep] = useState(1);
  const [saving, setSaving] = useState(false);
  const router = useRouter();
  const { user, profileId, syncSession } = useAuthStore();

  // Step 1: Personal
  const [name, setName] = useState(user?.user_metadata?.full_name || user?.user_metadata?.name || "");
  const [headline, setHeadline] = useState("");
  const [bio, setBio] = useState("");
  const [linkedin, setLinkedin] = useState("");

  // Step 2: Startup
  const [startupName, setStartupName] = useState("");
  // The founder's name follows step 1 until they change it here.
  const [typedFounder, setFounder] = useState<string | null>(null);
  const founder = typedFounder ?? name;
  const [cofounders, setCofounders] = useState<string[]>([]);
  const [industry, setIndustry] = useState(INDUSTRIES[0]);
  const [stage, setStage] = useState<string>("idea");
  const [description, setDescription] = useState("");

  const startupCreatedRef = useRef(false);

  const handleComplete = async () => {
    if (!user) return;
    setSaving(true);

    try {
      // 1. Update profile
      const { error: profileError } = await profileService.updateProfile(user.id, {
        name: name || undefined,
        headline: headline || undefined,
        bio: bio || undefined,
        linkedin_url: linkedin || undefined,
      });
      if (profileError) throw new Error("We couldn't save your profile.");

      // 2. Resolve the correct profile.id for DB operations
      let ownerProfileId = profileId;
      if (!ownerProfileId) {
        const { data: freshProfile } = await profileService.getCurrentProfile();
        ownerProfileId = freshProfile?.id ?? null;
      }

      // 3. Create startup
      // Skip if a previous attempt already created it (then failed a later step).
      if (startupName.trim() && ownerProfileId && !startupCreatedRef.current) {
        const { error: startupError } = await startupService.createStartup({
          owner_id: ownerProfileId,
          name: startupName.trim(),
          ...cleanFounders(founder, cofounders),
          slug: startupName,
          industry,
          stage: stage as any,
          description: description || null,
          website: null,
          logo_url: null,
          cover_image: null,
          status: "active",
          visibility: "public",
        });
        if (startupError) throw new Error(`We couldn't create ${startupName.trim()}.`);
        startupCreatedRef.current = true;
      }

      // 4. Complete onboarding
      const { error: onboardingError } = await profileService.completeOnboarding(user.id);
      if (onboardingError) throw new Error("We couldn't finish setting up your account.");
      await syncSession();
      router.push("/home");
    } catch (e) {
      console.error("Onboarding error:", e);
      toast.error(`${e instanceof Error ? e.message : "Something went wrong."} Please try again.`);
    } finally {
      setSaving(false);
    }
  };

  const handleNext = async () => {
    if (step < 2) {
      setStep(step + 1);
      window.scrollTo(0, 0);
    } else {
      await handleComplete();
    }
  };

  const canProceed = () => {
    if (step === 1) return name.trim().length > 0;
    if (step === 2) return startupName.trim().length > 0;
    return true;
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Progress */}
      <div className="flex items-center gap-2 mb-2">
        {[1, 2].map((s) => (
          <div key={s} className="flex items-center gap-2 flex-1">
            <div className={`h-1.5 rounded-full flex-1 transition-all duration-500 ${s <= step ? "bg-primary" : "bg-white/10"}`} />
          </div>
        ))}
      </div>

      {step === 1 && (
        <div className="space-y-5 animate-in fade-in slide-in-from-bottom-4">
          <h2 className="text-2xl font-bold text-on-surface">Personal profile</h2>
          <p className="text-sm text-on-surface-variant">Tell us about yourself. This helps talent and investors connect with you.</p>

          <div className="space-y-2">
            <label htmlFor="founder-1" className="text-sm text-on-surface-variant font-medium">Full name *</label>
            <input id="founder-1"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full bg-surface-container-high border border-white/10 rounded-lg p-3 text-base text-white focus:border-white/40 focus:outline-none transition-colors"
              placeholder="Your full name"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="founder-2" className="text-sm text-on-surface-variant font-medium">Headline</label>
            <input id="founder-2"
              type="text"
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              className="w-full bg-surface-container-high border border-white/10 rounded-lg p-3 text-base text-white focus:border-white/40 focus:outline-none transition-colors"
              placeholder="e.g. Founder & CEO @ YourStartup"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="founder-3" className="text-sm text-on-surface-variant font-medium">Bio</label>
            <textarea id="founder-3"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full bg-surface-container-high border border-white/10 rounded-lg p-3 text-base text-white focus:border-white/40 focus:outline-none min-h-[100px] resize-none transition-colors"
              placeholder="Tell us about your experience and what drives you..."
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="founder-4" className="text-sm text-on-surface-variant font-medium">LinkedIn URL</label>
            <input id="founder-4"
              type="url"
              value={linkedin}
              onChange={(e) => setLinkedin(e.target.value)}
              className="w-full bg-surface-container-high border border-white/10 rounded-lg p-3 text-base text-white focus:border-white/40 focus:outline-none transition-colors"
              placeholder="https://linkedin.com/in/yourprofile"
            />
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-5 animate-in fade-in slide-in-from-bottom-4">
          <h2 className="text-2xl font-bold text-on-surface">Startup details</h2>
          <p className="text-sm text-on-surface-variant">Set up your startup. A workspace will be created automatically.</p>

          <div className="space-y-2">
            <label htmlFor="founder-5" className="text-sm text-on-surface-variant font-medium">Startup name *</label>
            <input id="founder-5"
              type="text"
              value={startupName}
              onChange={(e) => setStartupName(e.target.value)}
              className="w-full bg-surface-container-high border border-white/10 rounded-lg p-3 text-base text-white focus:border-white/40 focus:outline-none transition-colors"
              placeholder="e.g. AlloySphere"
              aria-describedby="founder-5-hint"
            />
            <StartupNameHint id="founder-5-hint" startupName={startupName} founder={founder} />
          </div>

          <FounderNames
            founder={founder}
            cofounders={cofounders}
            onFounder={setFounder}
            onCofounders={setCofounders}
            inputClassName="w-full bg-surface-container-high border border-white/10 rounded-lg p-3 text-base text-white focus:border-white/40 focus:outline-none transition-colors"
          />

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <label htmlFor="founder-6" className="text-sm text-on-surface-variant font-medium">Industry</label>
              <select id="founder-6"
                value={industry}
                onChange={(e) => setIndustry(e.target.value)}
                className="w-full bg-surface-container-high border border-white/10 rounded-lg p-3 text-base text-white focus:border-white/40 focus:outline-none appearance-none transition-colors"
              >
                {INDUSTRIES.map((ind) => (
                  <option key={ind} value={ind}>{ind}</option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <label htmlFor="founder-7" className="text-sm text-on-surface-variant font-medium">Stage</label>
              <select id="founder-7"
                value={stage}
                onChange={(e) => setStage(e.target.value)}
                className="w-full bg-surface-container-high border border-white/10 rounded-lg p-3 text-base text-white focus:border-white/40 focus:outline-none appearance-none transition-colors"
              >
                {STAGES.map((s) => (
                  <option key={s.value} value={s.value}>{s.label}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <label htmlFor="founder-9" className="text-sm text-on-surface-variant font-medium">Description</label>
            <textarea id="founder-9"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full bg-surface-container-high border border-white/10 rounded-lg p-3 text-base text-white focus:border-white/40 focus:outline-none min-h-[100px] resize-none transition-colors"
              placeholder="Describe what your startup does, the problem it solves, and your unique approach..."
            />
          </div>
        </div>
      )}

      <div className="flex justify-between mt-6 pt-6 border-t border-white/10">
        <button
          onClick={() => setStep(step - 1)}
          disabled={step === 1}
          className="px-6 py-2.5 rounded-xl text-sm font-semibold text-on-surface-variant hover:text-white disabled:opacity-30 transition-colors"
        >
          Back
        </button>
        <button
          onClick={handleNext}
          disabled={!canProceed() || saving}
          className="px-8 py-2.5 bg-primary text-on-primary rounded-xl text-sm font-semibold hover:bg-primary/90 disabled:opacity-50 transition-all"
        >
          {saving ? (
            <span className="flex items-center gap-2">
              <span className="w-4 h-4 border-2 border-black/30 border-t-black rounded-full animate-spin" />
              Setting up...
            </span>
          ) : step === 2 ? "Launch Startup" : "Continue"}
        </button>
      </div>
    </div>
  );
}
