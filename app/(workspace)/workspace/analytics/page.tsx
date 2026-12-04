import Link from "next/link";

export default function AnalyticsPage() {
  return (
    <div className="w-full max-w-[1200px] mx-auto animate-in fade-in">
      <header className="mb-6">
        <h1 className="text-2xl sm:text-3xl font-bold text-on-surface">Analytics</h1>
        <p className="text-sm text-on-surface-variant mt-1">Review pipeline and team metrics for your startup.</p>
      </header>
      <div className="glass-panel rounded-2xl border border-white/10 p-8 sm:p-12 text-center">
        <span aria-hidden="true" className="material-symbols-outlined text-[48px] text-white/20 mb-4 block">analytics</span>
        <h2 className="text-xl font-bold text-white mb-2">Pipeline Metrics Available on Home</h2>
        <p className="text-sm text-on-surface-variant max-w-md mx-auto mb-6">
          View live role, application, and pitch request telemetry from your Founder Dashboard or Recruitment console.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link href="/home" className="px-5 py-2 bg-primary text-on-primary rounded-xl text-sm font-semibold hover:bg-primary/90">
            Founder Dashboard
          </Link>
          <Link href="/workspace/recruitment" className="px-5 py-2 bg-white/5 border border-white/10 text-white rounded-xl text-sm font-semibold hover:bg-white/10">
            Recruitment Console
          </Link>
        </div>
      </div>
    </div>
  );
}
