"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { authService } from "@/lib/services/auth.service";
import { AlloyStage } from "@/components/alloy/alloy-stage";
import { BrandMark } from "@/components/layout/brand-mark";
import { useAuthStore } from "@/lib/store/useAuthStore";

/** Why a sign-in came back here (set by app/auth/callback). */
const SIGN_IN_ERRORS: Record<string, string> = {
  too_many_attempts: "Too many sign-in attempts. Wait a few minutes, then try again.",
  auth_callback_error: "Google sign-in didn't finish. Please try again.",
};

export default function LoginPage() {
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const { isAuthenticated, role, onboardingComplete, loading } = useAuthStore();

  // Redirect authenticated users away from login
  useEffect(() => {
    if (loading) return;
    if (!isAuthenticated) return;

    if (onboardingComplete) {
      router.push("/home");
    } else if (role && role !== "talent") {
      // They have an explicitly-chosen role, go to onboarding
      router.push("/onboarding");
    } else {
      // No explicit role yet — send to role selection
      router.push("/role-selection");
    }
  }, [isAuthenticated, role, onboardingComplete, loading, router]);

  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get("error");
    // Read after mount: the server render has no address query on this static page.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (code) setError(SIGN_IN_ERRORS[code] ?? SIGN_IN_ERRORS.auth_callback_error);
  }, []);

  const handleGoogleLogin = async () => {
    setError(null);
    const { error: signInError } = await authService.signInWithGoogle();
    if (signInError) setError("We couldn't open Google sign-in. Check your connection and try again.");
  };

  return (
    <main className="theme-cloud grid min-h-screen sm:landscape:grid-cols-2 lg:grid-cols-2">
      <div className="relative min-h-[34svh] bg-graphite lg:min-h-screen">
        <Link href="/" aria-label="AlloySphere Home" className="absolute left-5 top-4 z-10 inline-flex min-h-11 items-center gap-2 text-cloud sm:left-8">
          <BrandMark className="h-6 w-6 text-sunshine" />
          <span className="text-lg font-bold tracking-tight [font-stretch:112%]">AlloySphere</span>
        </Link>
        <AlloyStage className="absolute inset-x-0 bottom-0 top-12 lg:top-0" />
      </div>

      <div className="flex items-start justify-center px-5 py-10 sm:px-8 lg:items-center">
        <div className="w-full max-w-md">
          <h1 className="display text-4xl sm:text-5xl">Welcome back</h1>
          <p className="mt-4 text-lg text-on-surface-variant">Sign in to your startup, your applications or your shortlist.</p>

          {error && (
            <p role="alert" className="mt-6 rounded-lg border-2 border-graphite bg-sunshine px-4 py-3 text-base font-medium text-graphite">
              {error}
            </p>
          )}

          <button
            type="button"
            onClick={handleGoogleLogin}
            className="mt-8 flex min-h-14 w-full items-center justify-center gap-3 rounded-lg bg-graphite px-5 text-base font-semibold text-cloud transition-colors hover:bg-[#34383f]"
          >
            <GoogleMark />
            Continue with Google
          </button>

          <p className="mt-6">
            New to AlloySphere?{" "}
            <Link href="/role-selection" className="font-semibold underline underline-offset-4">
              Create a free account
            </Link>
          </p>
          <p className="mt-10 text-sm leading-relaxed text-on-surface-variant">
            By continuing, you confirm that you are 18 or older and agree to AlloySphere&apos;s{" "}
            <Link href="/terms" className="underline underline-offset-4">
              Terms of Service
            </Link>{" "}
            and{" "}
            <Link href="/privacy" className="underline underline-offset-4">
              Privacy Policy
            </Link>
            .
          </p>
        </div>
      </div>
    </main>
  );
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5">
      <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.500 5.500 0 0 1-2.400 3.600v3h3.900c2.200-2.100 3.500-5.200 3.500-8.800Z" />
      <path fill="#34A853" d="M12 24c3.200 0 6-1.100 7.900-2.900l-3.900-3c-1.100.700-2.400 1.200-4 1.200-3.100 0-5.800-2.100-6.700-5H1.300v3.100A12 12 0 0 0 12 24Z" />
      <path fill="#FBBC05" d="M5.300 14.300a7.200 7.200 0 0 1 0-4.600V6.600h-4a12 12 0 0 0 0 10.800l4-3.100Z" />
      <path fill="#EA4335" d="M12 4.800c1.800 0 3.300.6 4.600 1.800L20 3.200A12 12 0 0 0 1.300 6.600l4 3.100c.9-2.900 3.600-4.900 6.700-4.900Z" />
    </svg>
  );
}
