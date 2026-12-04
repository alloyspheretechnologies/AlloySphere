import Link from "next/link";

export default function DiscussionsPage() {
  return (
    <div className="w-full max-w-[1200px] mx-auto animate-in fade-in">
      <header className="mb-6">
        <h1 className="text-2xl sm:text-3xl font-bold text-on-surface">Discussions</h1>
        <p className="text-sm text-on-surface-variant mt-1">Collaborate and share updates with your startup team.</p>
      </header>
      <div className="glass-panel rounded-2xl border border-white/10 p-8 sm:p-12 text-center">
        <span aria-hidden="true" className="material-symbols-outlined text-[48px] text-white/20 mb-4 block">forum</span>
        <h2 className="text-xl font-bold text-white mb-2">No Team Threads Yet</h2>
        <p className="text-sm text-on-surface-variant max-w-md mx-auto mb-6">
          Post public updates in the Community Feed or coordinate directly with members on your team roster.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link href="/feed" className="px-5 py-2 bg-primary text-on-primary rounded-xl text-sm font-semibold hover:bg-primary/90">
            Open Community Feed
          </Link>
          <Link href="/workspace/team" className="px-5 py-2 bg-white/5 border border-white/10 text-white rounded-xl text-sm font-semibold hover:bg-white/10">
            View Team
          </Link>
        </div>
      </div>
    </div>
  );
}
