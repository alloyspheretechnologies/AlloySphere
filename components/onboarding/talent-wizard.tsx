"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { profileService } from "@/lib/services/profile.service";
import { useAuthStore } from "@/lib/store/useAuthStore";
import { toast } from "@/components/shared/toast";
import { cleanLink, LINK_HELP } from "@/lib/links";

const SKILL_OPTIONS = [
  "React", "TypeScript", "Next.js", "Node.js", "Python", "Go", "Rust",
  "PostgreSQL", "MongoDB", "AWS", "Docker", "Kubernetes",
  "UI/UX Design", "Figma", "Product Management", "Data Science",
  "Machine Learning", "DevOps", "Swift", "Kotlin", "Flutter",
  "Blockchain", "Growth Marketing", "Content Strategy", "Sales",
  "Java", "C / C++", "Embedded Systems", "IoT", "Robotics", "CAD / SolidWorks", "Video Editing",
];

export default function TalentWizard() {
  const [step, setStep] = useState(1);
  const [saving, setSaving] = useState(false);
  const router = useRouter();
  const { user, syncSession } = useAuthStore();

  // Step 1: Personal
  const [name, setName] = useState(user?.user_metadata?.full_name || user?.user_metadata?.name || "");
  const [headline, setHeadline] = useState("");
  const [bio, setBio] = useState("");
  const [location, setLocation] = useState("");

  // Step 2: Skills
  const [selectedSkills, setSelectedSkills] = useState<string[]>([]);
  const [customSkill, setCustomSkill] = useState("");
  const [portfolioUrl, setPortfolioUrl] = useState("");
  const [githubUrl, setGithubUrl] = useState("");

  const toggleSkill = (skill: string) => {
    setSelectedSkills((prev) =>
      prev.includes(skill) ? prev.filter((s) => s !== skill) : [...prev, skill]
    );
  };

  // Skills typed by hand sit in the same list as the suggested ones.
  const addSkill = () => {
    const typed = customSkill.trim().replace(/\s+/g, " ").slice(0, 40);
    if (!typed) return;
    const known = [...SKILL_OPTIONS, ...selectedSkills].find((s) => s.toLowerCase() === typed.toLowerCase());
    setSelectedSkills((prev) => (known && prev.includes(known) ? prev : [...prev, known ?? typed]));
    setCustomSkill("");
  };

  const handleComplete = async () => {
    if (!user) return;
    const portfolio = cleanLink(portfolioUrl);
    const github = cleanLink(githubUrl);
    if (portfolio === undefined || github === undefined) {
      toast.error(`${portfolio === undefined ? "Portfolio" : "GitHub"}: ${LINK_HELP}`);
      return;
    }
    setSaving(true);
    try {
      const { error: profileError } = await profileService.updateProfile(user.id, {
        name: name || undefined,
        headline: headline || undefined,
        bio: bio || undefined,
        location: location || undefined,
        skills: selectedSkills,
        portfolio_url: portfolio ?? undefined,
        github_url: github ?? undefined,
      });
      if (profileError) throw new Error("We couldn't save your profile.");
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
    if (step === 2) return selectedSkills.length > 0;
    return true;
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Progress */}
      <div className="flex items-center gap-2 mb-2">
        {[1, 2].map((s) => (
          <div key={s} className="flex-1">
            <div className={`h-1.5 rounded-full transition-all duration-500 ${s <= step ? "bg-primary" : "bg-white/10"}`} />
          </div>
        ))}
      </div>

      {step === 1 && (
        <div className="space-y-5 animate-in fade-in slide-in-from-bottom-4">
          <h2 className="text-2xl font-bold text-on-surface">Personal profile</h2>
          <p className="text-sm text-on-surface-variant">Tell startups who you are and what you bring to the table.</p>

          <div className="space-y-2">
            <label htmlFor="talent-1" className="text-sm text-on-surface-variant font-medium">Full name *</label>
            <input id="talent-1" type="text" value={name} onChange={(e) => setName(e.target.value)}
              className="w-full bg-surface-container-high border border-white/10 rounded-lg p-3 text-base text-white focus:border-white/40 focus:outline-none transition-colors"
              placeholder="Your full name" />
          </div>
          <div className="space-y-2">
            <label htmlFor="talent-2" className="text-sm text-on-surface-variant font-medium">Headline</label>
            <input id="talent-2" type="text" value={headline} onChange={(e) => setHeadline(e.target.value)}
              className="w-full bg-surface-container-high border border-white/10 rounded-lg p-3 text-base text-white focus:border-white/40 focus:outline-none transition-colors"
              placeholder="e.g. Senior Full-Stack Engineer" />
          </div>
          <div className="space-y-2">
            <label htmlFor="talent-3" className="text-sm text-on-surface-variant font-medium">Bio</label>
            <textarea id="talent-3" value={bio} onChange={(e) => setBio(e.target.value)}
              className="w-full bg-surface-container-high border border-white/10 rounded-lg p-3 text-base text-white focus:border-white/40 focus:outline-none min-h-[100px] resize-none transition-colors"
              placeholder="Share your experience, passions, and what you're looking for..." />
          </div>
          <div className="space-y-2">
            <label htmlFor="talent-4" className="text-sm text-on-surface-variant font-medium">Location</label>
            <input id="talent-4" type="text" value={location} onChange={(e) => setLocation(e.target.value)}
              className="w-full bg-surface-container-high border border-white/10 rounded-lg p-3 text-base text-white focus:border-white/40 focus:outline-none transition-colors"
              placeholder="e.g. Chennai" />
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-5 animate-in fade-in slide-in-from-bottom-4">
          <h2 className="text-2xl font-bold text-on-surface">Skills & portfolio</h2>
          <p className="text-sm text-on-surface-variant">Select your skills so we can match you with the right startups.</p>

          <div>
            <label className="text-sm text-on-surface-variant font-medium block mb-3">Skills * (select at least 1)</label>
            <div className="flex flex-wrap gap-2">
              {[...SKILL_OPTIONS, ...selectedSkills.filter((s) => !SKILL_OPTIONS.includes(s))].map((skill) => (
                <button
                  type="button"
                  aria-pressed={selectedSkills.includes(skill)}
                  key={skill}
                  onClick={() => toggleSkill(skill)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                    selectedSkills.includes(skill)
                      ? "bg-graphite text-cloud border-graphite"
                      : "bg-surface-container-high border-white/10 text-on-surface-variant hover:border-white/30 hover:text-white"
                  }`}
                >
                  {skill}
                </button>
              ))}
            </div>
            <div className="mt-4 flex gap-2">
              <input aria-label="Add a skill that isn't listed" type="text" value={customSkill} maxLength={40}
                onChange={(e) => setCustomSkill(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addSkill(); } }}
                className="min-w-0 flex-1 bg-surface-container-high border border-white/10 rounded-lg p-3 text-base text-white focus:border-white/40 focus:outline-none transition-colors"
                placeholder="Not listed? Type it here" />
              <button type="button" onClick={addSkill} disabled={!customSkill.trim()}
                className="shrink-0 rounded-lg border border-white/30 px-5 text-sm font-semibold text-white hover:border-white disabled:opacity-40">
                Add
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <label htmlFor="talent-5" className="text-sm text-on-surface-variant font-medium">Portfolio URL</label>
            <input id="talent-5" type="url" value={portfolioUrl} onChange={(e) => setPortfolioUrl(e.target.value)}
              className="w-full bg-surface-container-high border border-white/10 rounded-lg p-3 text-base text-white focus:border-white/40 focus:outline-none transition-colors"
              placeholder="https://yourportfolio.com" />
          </div>
          <div className="space-y-2">
            <label htmlFor="talent-6" className="text-sm text-on-surface-variant font-medium">GitHub URL</label>
            <input id="talent-6" type="url" value={githubUrl} onChange={(e) => setGithubUrl(e.target.value)}
              className="w-full bg-surface-container-high border border-white/10 rounded-lg p-3 text-base text-white focus:border-white/40 focus:outline-none transition-colors"
              placeholder="https://github.com/yourusername" />
          </div>
        </div>
      )}

      <div className="flex justify-between mt-6 pt-6 border-t border-white/10">
        <button onClick={() => setStep(step - 1)} disabled={step === 1}
          className="px-6 py-2.5 rounded-xl text-sm font-semibold text-on-surface-variant hover:text-white disabled:opacity-30 transition-colors">
          Back
        </button>
        <button onClick={handleNext} disabled={!canProceed() || saving}
          className="px-8 py-2.5 bg-primary text-on-primary rounded-xl text-sm font-semibold hover:bg-primary/90 disabled:opacity-50 transition-all">
          {saving ? (
            <span className="flex items-center gap-2">
              <span className="w-4 h-4 border-2 border-black/30 border-t-black rounded-full animate-spin" />
              Setting up...
            </span>
          ) : step === 2 ? "Go to your home page" : "Continue"}
        </button>
      </div>
    </div>
  );
}
