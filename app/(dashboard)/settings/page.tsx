"use client";

import { Icon, type IconName } from "@/components/ui/icon";
import { AppHeader } from "@/components/layout/app-header";
import Link from "next/link";
import { useEffect, useState } from "react";
import { profileService } from "@/lib/services/profile.service";
import { exportAccountData } from "@/lib/services/account-export.service";
import { useAuthStore } from "@/lib/store/useAuthStore";
import AvatarUpload from "@/components/settings/avatar-upload";
import { toast } from "@/components/shared/toast";
import { EmailPreferences } from "@/components/settings/email-preferences";
import { cleanLink, LINK_HELP } from "@/lib/links";

type SettingsSection = "profile" | "account" | "notifications" | "privacy" | "danger";

export default function SettingsPage() {
  const { user, logout, syncSession } = useAuthStore();
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeSection, setActiveSection] = useState<SettingsSection>("profile");
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [signingOut, setSigningOut] = useState(false);
  const [exporting, setExporting] = useState(false);

  // Profile form fields
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [headline, setHeadline] = useState("");
  const [bio, setBio] = useState("");
  const [skills, setSkills] = useState("");
  const [location, setLocation] = useState("");
  const [github, setGithub] = useState("");
  const [linkedin, setLinkedin] = useState("");
  const [portfolio, setPortfolio] = useState("");

  // Privacy prefs (explicit opt-in for public talent directory)
  const [profilePublic, setProfilePublic] = useState(false);
  const [savingPrivacy, setSavingPrivacy] = useState(false);

  const loadData = async () => {
    // Deep link from emails: /settings?section=notifications
    const section = new URLSearchParams(window.location.search).get("section");
    if (section && ["profile", "account", "notifications", "privacy", "danger"].includes(section)) {
      setActiveSection(section as SettingsSection);
    }
    try {
      const { data } = await profileService.getCurrentProfile();
      if (data) {
        setProfile(data);
        setName(data.name || "");
        setUsername(data.username || "");
        setHeadline(data.headline || "");
        setBio(data.bio || "");
        setSkills(data.skills?.join(", ") || "");
        setLocation(data.location || "");
        setGithub(data.github_url || "");
        setLinkedin(data.linkedin_url || "");
        setPortfolio(data.portfolio_url || "");
        if (typeof (data as any).is_public === "boolean") {
          setProfilePublic((data as any).is_public);
        }

      }
    } catch (e) { console.error(e); } finally { setLoading(false); }
  };

  useEffect(() => { loadData(); }, []);


  const handleSave = async () => {
    if (!profile) return;
    const links = { GitHub: cleanLink(github), LinkedIn: cleanLink(linkedin), Portfolio: cleanLink(portfolio) };
    const bad = Object.entries(links).find(([, v]) => v === undefined);
    if (bad) {
      setMessage({ type: "error", text: `${bad[0]}: ${LINK_HELP}` });
      toast.error(`${bad[0]}: ${LINK_HELP}`);
      return;
    }
    setSaving(true);
    setMessage(null);
    try {
      const { error } = await profileService.updateProfile(profile.user_id, {
        name: name.trim(), headline, bio, location,
        // Empty means "no username": storing "" would clash with the next person who leaves it blank.
        username: username.trim() || null,
        github_url: links.GitHub, linkedin_url: links.LinkedIn, portfolio_url: links.Portfolio,
        skills: skills ? skills.split(",").map(s => s.trim()).filter(Boolean) : [],
      });
      if (error) {
        const taken = error.code === "23505" && /username/i.test(`${error.message} ${error.details ?? ""}`);
        const text = taken ? "That username is already taken. Try another one." : "Failed to save settings. Please try again.";
        setMessage({ type: "error", text });
        toast.error(text);
        return;
      }
      await syncSession();
      await loadData();
      setMessage({ type: "success", text: "Settings saved successfully!" });
      toast.success("Settings saved successfully!");
      setTimeout(() => setMessage(null), 3000);
    } catch (e) { 
      console.error(e);
      setMessage({ type: "error", text: "Failed to save settings." });
      toast.error("Failed to save settings. Please try again.");
    } finally { setSaving(false); }
  };

  // Saved straight away, like the email switches: this section has no Save button.
  const togglePublic = async () => {
    if (!profile || savingPrivacy) return;
    const next = !profilePublic;
    setProfilePublic(next);
    setSavingPrivacy(true);
    const { error } = await profileService.updateProfile(profile.user_id, { is_public: next });
    setSavingPrivacy(false);
    if (error) {
      setProfilePublic(!next);
      toast.error("Couldn't change who sees your profile. Please try again.");
      return;
    }
    toast.success(next ? "Your profile is public." : "Your profile is no longer public.");
  };

  const handleExportData = async () => {
    if (!profile || exporting) return;
    setExporting(true);
    try {
      const payload = await exportAccountData(profile, user?.email ?? null);
      const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `alloysphere-data-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success("Your data has been exported.");
    } catch (e) {
      console.error(e);
      toast.error("Unable to export your data. Please try again.");
    } finally {
      setExporting(false);
    }
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await logout();
      // logout() from the store already redirects to /login
    } catch (e) {
      console.error(e);
      setSigningOut(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (!confirm("Delete your account? This removes your profile, files, applications and messages, and any startup you own with its team, roles and data room. It cannot be undone.")) return;
    setSigningOut(true);
    try {
      // Call our secure backend endpoint to delete the user from auth.users
      const res = await fetch('/api/auth/delete-account', {
        method: 'POST',
      });
      
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to delete account");
      }

      // Then clear the local session and redirect
      await logout();
    } catch (e) {
      console.error(e);
      toast.error("Failed to delete account. Please try again or contact support.");
      setSigningOut(false);
    }
  };

  const sections: { id: SettingsSection; label: string; icon: IconName }[] = [
    { id: "profile", label: "Profile", icon: "person" },
    { id: "account", label: "Account", icon: "manage_accounts" },
    { id: "notifications", label: "Notifications", icon: "notifications" },
    { id: "privacy", label: "Privacy", icon: "lock" },
    { id: "danger", label: "Danger zone", icon: "warning" },
  ];

  if (loading) return (
    <div className="flex items-center justify-center py-20">
      <div className="w-8 h-8 border-2 border-white/20 border-t-white rounded-full animate-spin" />
    </div>
  );

  return (
    <div className="w-full animate-in fade-in pb-12">
      <AppHeader title="Settings" lead="Your account, profile and preferences." art="settings" />

      {/* Message */}
      {message && (
        <div className={`p-4 rounded-xl mb-6 text-sm font-medium border ${
          message.type === "success" ? "bg-graphite text-cloud" : "bg-red-500/10 border-red-500/20 text-red-400"
        }`}>
          {message.text}
        </div>
      )}

      <div className="flex flex-col md:flex-row gap-4 md:gap-6">
        {/* Navigation — horizontal scrollable on mobile, vertical sidebar on desktop */}
        <nav className="md:w-56 shrink-0">
          {/* Mobile: horizontal scrollable tabs */}
          <div className="md:hidden mobile-scroll-x -mx-3 px-3">
            <div className="flex gap-1.5 pb-2 min-w-max">
              {sections.map((sec) => (
                <button
                  key={sec.id}
                  onClick={() => setActiveSection(sec.id)}
                  className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium whitespace-nowrap transition-all min-h-0 ${
                    activeSection === sec.id
                      ? "bg-white/10 text-white font-semibold border border-white/10"
                      : sec.id === "danger"
                      ? "text-red-400 bg-red-500/5 border border-red-500/10"
                      : "text-on-surface-variant bg-white/[0.03] border border-white/5 hover:bg-white/5"
                  }`}
                >
                  <Icon name={sec.icon} className="text-[16px]" />
                  {sec.label}
                </button>
              ))}
              <button
                onClick={handleSignOut}
                disabled={signingOut}
                className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium whitespace-nowrap text-red-400 bg-red-500/5 border border-red-500/10 min-h-0 disabled:opacity-50"
              >
                <Icon name="logout" className="text-[16px]" />
                {signingOut ? "Signing out..." : "Sign out"}
              </button>
            </div>
          </div>

          {/* Desktop: vertical sidebar */}
          <div className="hidden md:block glass-panel rounded-2xl border border-white/10 p-2 md:sticky md:top-28">
            {sections.map((sec) => (
              <button
                key={sec.id}
                onClick={() => setActiveSection(sec.id)}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm transition-all ${
                  activeSection === sec.id
                    ? "bg-white/10 text-white font-semibold"
                    : sec.id === "danger"
                    ? "text-red-400 hover:text-red-400 hover:bg-red-500/5"
                    : "text-on-surface-variant hover:text-white hover:bg-white/5"
                }`}
              >
                <Icon name={sec.icon} className="text-[20px]" />
                {sec.label}
              </button>
            ))}

            <div className="border-t border-white/5 mt-2 pt-2">
              <button
                onClick={handleSignOut}
                disabled={signingOut}
                className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm text-red-400 hover:bg-red-500/10 transition-all disabled:opacity-50"
              >
                <Icon name="logout" className="text-[20px]" />
                {signingOut ? "Signing out..." : "Sign out"}
              </button>
            </div>
          </div>
        </nav>

        {/* Content */}
        <div className="flex-1 min-w-0">
          {/* Profile Settings */}
          {activeSection === "profile" && (
            <div className="glass-panel p-4 sm:p-6 md:p-8 rounded-2xl border border-white/10 space-y-6 md:space-y-8 animate-in fade-in">
              <div>
                <h2 className="text-xl font-bold text-white mb-1">Profile settings</h2>
                <p className="text-sm text-on-surface-variant">Update your public profile information.</p>
              </div>

              {/* Avatar */}
              <div className="pb-6 border-b border-white/5">
                <h3 className="text-sm font-semibold text-on-surface-variant mb-4">Profile photo</h3>
                <AvatarUpload
                  currentAvatarUrl={profile?.avatar_url || null}
                  onUploadSuccess={async (url) => {
                    setProfile((prev: any) => prev ? { ...prev, avatar_url: url } : null);
                    await syncSession();
                  }}
                />
              </div>

              {profile?.role === "investor" && (
                <div className="pb-6 border-b border-white/5">
                  <h3 className="text-sm font-semibold text-on-surface-variant mb-2">Investment preferences</h3>
                  <p className="mb-3 text-sm text-on-surface-variant">Your firm, thesis, ticket size, stages and industries, as founders see them.</p>
                  <Link href={`/investor/${profile.id}`} className="inline-flex min-h-10 items-center text-sm font-semibold text-white underline underline-offset-4">
                    Edit on your investor page
                  </Link>
                </div>
              )}

              {/* Personal Info */}
              <div>
                <h3 className="text-sm font-semibold text-on-surface-variant mb-4">Personal information</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label htmlFor="set-name" className="text-sm text-on-surface-variant font-medium">Full name</label>
                    <input id="set-name" type="text" value={name} onChange={(e) => setName(e.target.value)}
                      className="w-full bg-surface-container-high border border-white/10 rounded-xl p-3 text-sm text-white focus:border-white/30 focus:outline-none transition-all" />
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="set-username" className="text-sm text-on-surface-variant font-medium">Username</label>
                    <input id="set-username" type="text" value={username} onChange={(e) => setUsername(e.target.value)}
                      className="w-full bg-surface-container-high border border-white/10 rounded-xl p-3 text-sm text-white focus:border-white/30 focus:outline-none transition-all" placeholder="e.g. alexmorgan" />
                  </div>
                  <div className="space-y-2 md:col-span-2">
                    <label htmlFor="set-headline" className="text-sm text-on-surface-variant font-medium">Headline</label>
                    <input id="set-headline" type="text" value={headline} onChange={(e) => setHeadline(e.target.value)}
                      className="w-full bg-surface-container-high border border-white/10 rounded-xl p-3 text-sm text-white focus:border-white/30 focus:outline-none transition-all" placeholder="e.g. Senior Full-Stack Engineer" />
                  </div>
                  <div className="space-y-2 md:col-span-2">
                    <label htmlFor="set-bio" className="text-sm text-on-surface-variant font-medium">Bio</label>
                    <textarea id="set-bio" value={bio} onChange={(e) => setBio(e.target.value)}
                      className="w-full bg-surface-container-high border border-white/10 rounded-xl p-3 text-sm text-white focus:border-white/30 focus:outline-none min-h-[100px] resize-none transition-all" placeholder="Tell the community about yourself..." />
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="set-location" className="text-sm text-on-surface-variant font-medium">Location</label>
                    <input id="set-location" type="text" value={location} onChange={(e) => setLocation(e.target.value)}
                      className="w-full bg-surface-container-high border border-white/10 rounded-xl p-3 text-sm text-white focus:border-white/30 focus:outline-none transition-all" placeholder="e.g. San Francisco, CA" />
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="set-skills" className="text-sm text-on-surface-variant font-medium">Skills</label>
                    <input id="set-skills" type="text" value={skills} onChange={(e) => setSkills(e.target.value)}
                      className="w-full bg-surface-container-high border border-white/10 rounded-xl p-3 text-sm text-white focus:border-white/30 focus:outline-none transition-all" placeholder="React, UI Design, Marketing (comma separated)" />
                  </div>
                </div>
              </div>

              {/* Social Links */}
              <div className="pt-6 border-t border-white/5">
                <h3 className="text-sm font-semibold text-on-surface-variant mb-4">Social links</h3>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <label htmlFor="set-portfolio" className="text-sm text-on-surface-variant font-medium">Portfolio or website</label>
                    <div className="relative">
                      <Icon name="language" className="absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[18px]" />
                      <input id="set-portfolio" type="url" value={portfolio} onChange={(e) => setPortfolio(e.target.value)}
                        className="w-full bg-surface-container-high border border-white/10 rounded-xl p-3 pl-10 text-sm text-white focus:border-white/30 focus:outline-none transition-all" placeholder="https://..." />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="set-linkedin" className="text-sm text-on-surface-variant font-medium">LinkedIn URL</label>
                    <div className="relative">
                      <Icon name="link" className="absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[18px]" />
                      <input id="set-linkedin" type="url" value={linkedin} onChange={(e) => setLinkedin(e.target.value)}
                        className="w-full bg-surface-container-high border border-white/10 rounded-xl p-3 pl-10 text-sm text-white focus:border-white/30 focus:outline-none transition-all" placeholder="https://linkedin.com/in/..." />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="set-github" className="text-sm text-on-surface-variant font-medium">GitHub URL</label>
                    <div className="relative">
                      <Icon name="code" className="absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[18px]" />
                      <input id="set-github" type="url" value={github} onChange={(e) => setGithub(e.target.value)}
                        className="w-full bg-surface-container-high border border-white/10 rounded-xl p-3 pl-10 text-sm text-white focus:border-white/30 focus:outline-none transition-all" placeholder="https://github.com/..." />
                    </div>
                  </div>
                </div>
              </div>

              {/* Save */}
              <div className="pt-6 border-t border-white/10 flex justify-end">
                <button onClick={handleSave} disabled={saving}
                  className="px-8 py-3 bg-primary text-on-primary rounded-xl text-sm font-bold hover:bg-primary/90 transition-all disabled:opacity-50 btn-glow">
                  {saving ? "Saving..." : "Save changes"}
                </button>
              </div>
            </div>
          )}


          {/* Account Settings */}
          {activeSection === "account" && (
            <div className="glass-panel p-4 sm:p-6 md:p-8 rounded-2xl border border-white/10 space-y-6 md:space-y-8 animate-in fade-in">
              <div>
                <h2 className="text-xl font-bold text-white mb-1">Account</h2>
                <p className="text-sm text-on-surface-variant">Your account details and connected services.</p>
              </div>

              <div className="space-y-6">
                {/* Email */}
                <div className="p-4 bg-white/[0.02] border border-white/5 rounded-xl">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <Icon name="email" className="text-on-surface-variant" />
                      <div>
                        <div className="text-sm font-medium text-white">Email address</div>
                        <div className="text-xs text-on-surface-variant">{user?.email || "Not set"}</div>
                      </div>
                    </div>
                    <span className="text-xs px-2 py-0.5 rounded bg-graphite text-cloud font-bold">Verified</span>
                  </div>
                </div>

                {/* Role */}
                <div className="p-4 bg-white/[0.02] border border-white/5 rounded-xl">
                  <div className="flex items-center gap-3">
                    <Icon name="badge" className="text-on-surface-variant" />
                    <div>
                      <div className="text-sm font-medium text-white">Role</div>
                      <div className="text-xs text-on-surface-variant first-letter:uppercase">{profile?.role || "Not set"}</div>
                    </div>
                  </div>
                </div>

                {/* Connected Accounts */}
                <div>
                  <h3 className="text-sm font-semibold text-on-surface-variant mb-3">Connected accounts</h3>
                  <div className="p-4 bg-white/[0.02] border border-white/5 rounded-xl">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center">
                          <Icon name="account_circle" className="text-on-surface-variant text-[20px]" />
                        </div>
                        <div>
                          <div className="text-sm font-medium text-white">Google account</div>
                          <div className="text-xs text-on-surface-variant">{user?.email}</div>
                        </div>
                      </div>
                      <span className="text-xs px-2 py-0.5 rounded bg-graphite text-cloud font-bold">Connected</span>
                    </div>
                  </div>
                </div>

                {/* Sign Out */}
                <div className="pt-6 border-t border-white/5">
                  <h3 className="text-sm font-semibold text-on-surface-variant mb-3">Session</h3>
                  <button
                    onClick={handleSignOut}
                    disabled={signingOut}
                    className="flex items-center gap-3 px-5 py-3 bg-red-500/10 border border-red-500/20 rounded-xl text-sm font-semibold text-red-400 hover:bg-red-500/20 transition-all disabled:opacity-50"
                  >
                    <Icon name="logout" className="text-[20px]" />
                    {signingOut ? "Signing out..." : "Sign Out of AlloySphere"}
                  </button>
                  <p className="text-xs text-on-surface-variant mt-2">This ends your session on this device.</p>
                </div>
              </div>
            </div>
          )}

          {/* Notifications */}
          {activeSection === "notifications" && (
            <div className="glass-panel p-4 sm:p-6 md:p-8 rounded-2xl border border-white/10 space-y-6 md:space-y-8 animate-in fade-in">
              <div>
                <h2 className="text-xl font-bold text-white mb-1">Notifications</h2>
                <p className="text-sm text-on-surface-variant">Choose which updates AlloySphere emails you about.</p>
              </div>

              <EmailPreferences profileId={profile?.id ?? null} />
            </div>
          )}

          {/* Privacy */}
          {activeSection === "privacy" && (
            <div className="glass-panel p-4 sm:p-6 md:p-8 rounded-2xl border border-white/10 space-y-6 md:space-y-8 animate-in fade-in">
              <div>
                <h2 className="text-xl font-bold text-white mb-1">Privacy</h2>
                <p className="text-sm text-on-surface-variant">Control who sees your information.</p>
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between p-4 bg-white/[0.02] border border-white/5 rounded-xl">
                  <div>
                    <div className="text-sm font-medium text-white">Public profile</div>
                    <div className="text-xs text-on-surface-variant">People without an account can open your profile. Members can always see it.</div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={profilePublic}
                    aria-label="Public profile"
                    disabled={savingPrivacy}
                    onClick={togglePublic}
                    className={`w-11 h-6 rounded-full transition-all relative shrink-0 ${profilePublic ? "bg-primary" : "bg-white/10"}`}
                  >
                    <div className={`w-5 h-5 rounded-full transition-all absolute top-0.5 ${
                      profilePublic ? "left-[22px] bg-black" : "left-0.5 bg-white/40"
                    }`} />
                  </button>
                </div>
              </div>
            </div>
          )}


          {/* Danger Zone */}
          {activeSection === "danger" && (
            <div className="glass-panel p-4 sm:p-6 md:p-8 rounded-2xl border border-red-500/20 space-y-6 md:space-y-8 animate-in fade-in">
              <div>
                <h2 className="text-xl font-bold text-red-400 mb-1">Danger zone</h2>
                <p className="text-sm text-on-surface-variant">Irreversible actions that affect your account.</p>
              </div>

              <div className="space-y-4">
                <div className="p-4 bg-red-500/5 border border-red-500/10 rounded-xl">
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-medium text-white">Export my data</div>
                      <div className="text-xs text-on-surface-variant">Your profile, startups, roles, applications, posts, messages and requests, as a JSON file</div>
                    </div>
                    <button
                      type="button"
                      onClick={handleExportData}
                      disabled={exporting}
                      className="px-4 py-2 text-xs font-semibold border border-white/10 rounded-lg text-white hover:bg-white/5 transition-colors w-full sm:w-auto min-h-0">
                      {exporting ? "Exporting..." : "Export"}
                    </button>
                  </div>
                </div>

                <div className="p-4 bg-red-500/5 border border-red-500/10 rounded-xl">
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-medium text-red-400">Delete account</div>
                      <div className="text-xs text-on-surface-variant">Permanently delete your account and all associated data</div>
                    </div>
                    <button 
                      onClick={handleDeleteAccount}
                      disabled={signingOut}
                      className="px-4 py-2 text-xs font-semibold border border-red-500/20 rounded-lg text-red-400 hover:bg-red-500/10 transition-colors disabled:opacity-50 w-full sm:w-auto min-h-0"
                    >
                      {signingOut ? "Deleting..." : "Delete account"}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
