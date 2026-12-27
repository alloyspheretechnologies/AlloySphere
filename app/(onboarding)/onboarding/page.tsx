"use client";

import Link from "next/link";
import { AlloyStage } from "@/components/alloy/alloy-stage";
import { BrandMark } from "@/components/layout/brand-mark";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/lib/store/useAuthStore";
import { analyticsService } from "@/lib/services/analytics.service";
import FounderWizard from "@/components/onboarding/founder-wizard";
import TalentWizard from "@/components/onboarding/talent-wizard";
import InvestorWizard from "@/components/onboarding/investor-wizard";

const ROLES = ["founder", "talent", "investor"] as const;
const TITLE = {
  founder: "Set up your startup",
  talent: "Show what you can do",
  investor: "Tell founders what you back",
};

export default function OnboardingPage() {
  const router = useRouter();
  const { isAuthenticated, user, role, onboardingComplete, loading } = useAuthStore();

  useEffect(() => {
    if (loading) return; // Wait for session sync
    
    if (!isAuthenticated) {
      router.push("/login");
    } else if (!role) {
      router.push("/role-selection");
    } else if (onboardingComplete) {
      router.push("/home");
    }
  }, [isAuthenticated, role, onboardingComplete, loading, router]);

  // Everyone who signs up lands here once with a role, whichever way they came in.
  const userId = user?.id;
  useEffect(() => {
    if (!loading && userId && role && !onboardingComplete) {
      analyticsService.trackOnce(userId, "signup_completed", { role });
    }
  }, [loading, userId, role, onboardingComplete]);

  if (!role || onboardingComplete) return null;

  const piece = ROLES.indexOf(role as (typeof ROLES)[number]) as 0 | 1 | 2;

  return (
    <main className="theme-cloud grid min-h-screen grid-cols-1 lg:grid-cols-[1fr_1.4fr]">
      <div className="relative h-[24svh] min-h-44 overflow-hidden bg-graphite lg:sticky lg:top-0 lg:h-screen">
        <Link href="/" aria-label="AlloySphere Home" className="absolute left-5 top-4 z-10 inline-flex min-h-11 items-center gap-2 text-cloud sm:left-8">
          <BrandMark className="h-6 w-6 text-sunshine" />
          <span className="text-lg font-bold tracking-tight [font-stretch:112%]">AlloySphere</span>
        </Link>
        <AlloyStage focus={piece < 0 ? null : piece} className="absolute inset-0 max-lg:left-1/3" />
      </div>
      <div className="flex items-start justify-center min-w-0 px-5 py-10 sm:px-10 lg:items-center lg:px-16 lg:py-14">
        <div className="w-full max-w-2xl">
          <h1 className="display mb-6 text-4xl sm:text-5xl">{TITLE[role as keyof typeof TITLE] ?? "Set up your profile"}</h1>
          {role === "founder" && <FounderWizard />}
          {role === "talent" && <TalentWizard />}
          {role === "investor" && <InvestorWizard />}
        </div>
      </div>
    </main>
  );
}
