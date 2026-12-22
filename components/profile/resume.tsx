"use client";

import { useRef, useState, type ReactNode } from "react";
import { quietButton } from "@/components/profile/profile-top";
import { toast } from "@/components/shared/toast";
import { profileService } from "@/lib/services/profile.service";
import type { Profile } from "@/lib/types";

/** Opens a private resume in a new tab. */
export function ResumeButton({ path, className, children }: { path: string; className?: string; children: ReactNode }) {
  const open = async () => {
    // Open the tab before waiting for the link, or browsers block it.
    const tab = window.open("", "_blank");
    const { url } = await profileService.resumeLink(path);
    if (!url) {
      tab?.close();
      toast.error("Couldn't open the resume. It may have been removed. Try again, or ask for it in a message.");
      return;
    }
    if (tab) {
      tab.opener = null;
      tab.location.href = url;
    } else {
      window.location.href = url;
    }
  };

  return (
    <button type="button" onClick={open} className={className}>
      {children}
    </button>
  );
}

/** The talent's own resume, on their profile page. */
export function ResumeCard({
  profile,
  onChange,
}: {
  profile: Pick<Profile, "user_id" | "resume_url">;
  onChange: (path: string | null) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const save = async (file: File) => {
    setBusy(true);
    const { data, error } = await profileService.uploadResume(profile.user_id, file);
    setBusy(false);
    if (error || !data) {
      toast.error(error?.message ?? "Couldn't upload your resume. Please try again.");
      return;
    }
    onChange(data.resume_url);
    toast.success("Resume saved. Startups you apply to can open it.");
  };

  const remove = async () => {
    setBusy(true);
    const { error } = await profileService.removeResume(profile.user_id);
    setBusy(false);
    if (error) {
      toast.error("Couldn't remove your resume. Please try again.");
      return;
    }
    onChange(null);
    toast.success("Resume removed.");
  };

  return (
    <div className="glass-panel p-6 rounded-2xl border border-white/10">
      <h3 className="text-base font-bold text-white mb-2">Resume</h3>
      <p className="mb-4 text-[15px] text-on-surface-variant">
        {profile.resume_url
          ? "Only startups you apply to can open it."
          : "Add a PDF up to 10 MB. Only startups you apply to can open it."}
      </p>
      <input
        ref={input}
        type="file"
        accept="application/pdf"
        aria-label="Resume file"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) save(file);
        }}
      />
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <button type="button" disabled={busy} onClick={() => input.current?.click()} className={`${quietButton} disabled:opacity-50`}>
          {busy ? "Saving..." : profile.resume_url ? "Replace" : "Upload resume"}
        </button>
        {profile.resume_url && (
          <>
            <ResumeButton path={profile.resume_url} className="min-h-11 text-[15px] font-medium underline underline-offset-4">
              Open
            </ResumeButton>
            <button type="button" disabled={busy} onClick={remove} className="min-h-11 text-[15px] font-medium underline underline-offset-4 disabled:opacity-50">
              Remove
            </button>
          </>
        )}
      </div>
    </div>
  );
}
