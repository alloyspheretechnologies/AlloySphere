import Link from "next/link";

export default function TasksPage() {
  return (
    <div className="w-full max-w-[1200px] mx-auto animate-in fade-in">
      <header className="mb-6">
        <h1 className="text-2xl sm:text-3xl font-bold text-on-surface">Tasks</h1>
        <p className="text-sm text-on-surface-variant mt-1">Organize and track execution items across your team.</p>
      </header>
      <div className="glass-panel rounded-2xl border border-white/10 p-8 sm:p-12 text-center">
        <span aria-hidden="true" className="material-symbols-outlined text-[48px] text-white/20 mb-4 block">task_alt</span>
        <h2 className="text-xl font-bold text-white mb-2">No Tasks Created Yet</h2>
        <p className="text-sm text-on-surface-variant max-w-md mx-auto mb-6">
          Coordinate your team in Workspace Overview or invite collaborators before tracking sprint deliverables.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link href="/workspace" className="px-5 py-2 bg-primary text-on-primary rounded-xl text-sm font-semibold hover:bg-primary/90">
            Workspace Overview
          </Link>
          <Link href="/workspace/team" className="px-5 py-2 bg-white/5 border border-white/10 text-white rounded-xl text-sm font-semibold hover:bg-white/10">
            Manage Team
          </Link>
        </div>
      </div>
    </div>
  );
}
