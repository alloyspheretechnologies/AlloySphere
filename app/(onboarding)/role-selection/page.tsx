"use client";

import { Icon } from "@/components/ui/icon";
import Link from "next/link";

import { useRouter } from "next/navigation";
import { profileService } from "@/lib/services/profile.service";
import { useEffect, useState } from "react";
import { useAuthStore } from "@/lib/store/useAuthStore";
import { authService } from "@/lib/services/auth.service";
import { AlloyStage } from "@/components/alloy/alloy-stage";
import { BrandMark } from "@/components/layout/brand-mark";

const ROLES = [
  { id: "founder", title: "I’m building a startup", body: "Put your project up and find people to build it with.", colour: "#ffd23f" },
  { id: "talent", title: "I want to join a startup", body: "Find roles that match your skills and apply.", colour: "#ffffff" },
  { id: "investor", title: "I invest in startups", body: "Follow early-stage startups and request pitches.", colour: "#1c1e22" },
] as const;

function rememberRole(role: string) {
  // Store pending role in cookie for the auth callback
  document.cookie = `pending_role=${role}; path=/; max-age=3600`;
  // Set a cookie so middleware knows we have explicitly selected a role
  document.cookie = "role_selected=true; path=/; max-age=31536000";
}

export default function RoleSelectionPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [focus, setFocus] = useState<0 | 1 | 2 | null>(null);

  const { syncSession } = useAuthStore();

  useEffect(() => {
    // Only check profile routing if the user is already authenticated
    authService.getUser().then(({ user: currentUser }) => {
      if (!currentUser) {
        // Not authenticated — this is the normal sign-up flow, show role cards
        return;
      }
      // Authenticated user — check if they should be somewhere else
      profileService.getCurrentProfile().then(({ data }) => {
        if (data) {
          if (data.onboarding_complete) router.push("/home");
          else if (data.role && data.role !== "talent") router.push("/onboarding");
          else if (document.cookie.includes("role_selected=true")) router.push("/onboarding");
        }
      });
    });
  }, [router]);

  const selectRole = async (selectedRole: "founder" | "talent" | "investor") => {
    setLoading(true);
    rememberRole(selectedRole);

    const { user: currentUser } = await authService.getUser();

    if (currentUser) {
      await profileService.setRole(currentUser.id, selectedRole);
      await syncSession();
      router.push("/onboarding");
    } else {
      // Trigger Google Auth if not logged in
      await authService.signInWithGoogle(`${window.location.origin}/auth/callback`);
    }
  };

  return (
    <main className="theme-cloud grid min-h-screen sm:landscape:grid-cols-[1fr_1.4fr] lg:grid-cols-[1fr_1.15fr]">
      <div className="relative min-h-[30svh] bg-sunshine lg:min-h-screen">
        <Link href="/" aria-label="AlloySphere Home" className="absolute left-5 top-4 z-10 inline-flex min-h-11 items-center gap-2 text-graphite sm:left-8">
          <BrandMark className="h-6 w-6" />
          <span className="text-lg font-bold tracking-tight [font-stretch:112%]">AlloySphere</span>
        </Link>
        <AlloyStage focus={focus} className="absolute inset-x-0 bottom-0 top-12 lg:top-0" />
      </div>

      <div className="flex items-start justify-center px-5 py-10 sm:px-10 lg:items-center lg:px-16">
        <div className="w-full max-w-xl">
          <h1 className="display text-4xl sm:text-5xl">What brings you here?</h1>
          <p className="mt-4 text-lg text-on-surface-variant">Pick one to set up your free account. It takes a few minutes.</p>
          <p className="mt-3 text-sm leading-relaxed text-on-surface-variant">
            By picking one, you confirm that you are 18 or older and agree to AlloySphere&apos;s{" "}
            <Link href="/terms" className="underline underline-offset-4">
              Terms of Service
            </Link>{" "}
            and{" "}
            <Link href="/privacy" className="underline underline-offset-4">
              Privacy Policy
            </Link>
            .
          </p>

          <div className="mt-8 space-y-3">
            {ROLES.map((role, i) => (
              <button
                key={role.id}
                type="button"
                onClick={() => selectRole(role.id)}
                onPointerEnter={() => setFocus(i as 0 | 1 | 2)}
                onPointerLeave={() => setFocus(null)}
                onFocus={() => setFocus(i as 0 | 1 | 2)}
                onBlur={() => setFocus(null)}
                disabled={loading}
                className="glass-panel group flex w-full items-center gap-5 rounded-2xl p-5 text-left transition-colors hover:border-graphite disabled:opacity-50 sm:p-6"
              >
                <span
                  aria-hidden="true"
                  className="h-10 w-10 shrink-0 rounded-full border border-graphite/25 shadow-[inset_-5px_-6px_10px_rgba(28,30,34,.18)]"
                  style={{ background: role.colour }}
                />
                <span className="min-w-0 flex-1">
                  <span className="block text-xl font-semibold">{role.title}</span>
                  <span className="mt-0.5 block text-on-surface-variant">{role.body}</span>
                </span>
                <Icon name="chevron_right" className="transition-transform group-hover:translate-x-1" />
              </button>
            ))}
          </div>

          <p className="mt-8">
            Already have an account?{" "}
            <Link href="/login" className="font-semibold underline underline-offset-4">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}
