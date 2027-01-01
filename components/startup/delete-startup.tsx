"use client";

import { useState } from "react";
import { Modal } from "@/components/shared/modal";
import { toast } from "@/components/shared/toast";

/** Lets the owner delete their startup for good, after typing its name. */
export function DeleteStartup({ slug, name }: { slug: string; name: string }) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);

  const remove = async () => {
    setBusy(true);
    try {
      const res = await fetch(`/api/startups/${encodeURIComponent(slug)}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: typed }),
      });
      if (!res.ok) {
        toast.error((await res.json().catch(() => null))?.error ?? "Could not delete the startup. Please try again.");
        return;
      }
      // A full load, so no page keeps showing the deleted startup.
      window.location.href = "/home";
    } catch {
      toast.error("Could not delete the startup. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="glass-panel mt-6 rounded-2xl border border-red-500/30 p-5 sm:p-8">
      <h2 className="mb-1 text-lg font-bold text-white">Delete startup</h2>
      <p className="mb-4 max-w-[44rem] text-sm text-on-surface-variant">
        If you only want to hide it for now, set Visibility to Private above instead. Deleting can&apos;t be undone.
      </p>
      <button type="button" onClick={() => { setTyped(""); setOpen(true); }} className="min-h-10 rounded-lg border border-red-500/40 px-4 text-sm font-semibold text-red-400 hover:border-red-400">
        Delete startup
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title={`Delete ${name}?`} size="md">
        <div className="space-y-4">
          <p className="text-sm text-on-surface-variant">
            This removes its page, roles, applications, team, tasks, data room and fundraising details for everyone. Posts in the community stay with the people who wrote them.
          </p>
          <div className="space-y-2">
            <label htmlFor="delete-startup-name" className="text-sm font-medium text-on-surface-variant">Type {name} to confirm</label>
            <input
              id="delete-startup-name"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              autoComplete="off"
              className="w-full rounded-xl border border-white/10 bg-surface-container-high p-3 text-sm text-white focus:border-white/40 focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-3 border-t border-white/5 pt-4">
            <button type="button" onClick={() => setOpen(false)} className="px-4 py-2 text-sm text-on-surface-variant hover:text-white">Cancel</button>
            <button type="button" onClick={remove} disabled={busy || typed.trim() !== name.trim()} className="rounded-xl bg-red-500/80 px-6 py-2 text-sm font-semibold text-white hover:bg-red-500 disabled:opacity-50">
              {busy ? "Deleting..." : "Delete for good"}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
