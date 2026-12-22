"use client";

/** Remembers the role someone wanted to apply for while they sign in or sign up (localStorage). */
const KEY = "alloysphere_pending_role";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function savePendingRole(opportunityId: string) {
  try {
    if (UUID.test(opportunityId)) localStorage.setItem(KEY, JSON.stringify({ id: opportunityId, at: Date.now() }));
  } catch {
    /* storage off */
  }
}

export function takePendingRole(): string | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    localStorage.removeItem(KEY);
    const { id, at } = JSON.parse(raw) as { id?: string; at?: number };
    // Only within a day of choosing the role.
    if (!id || !UUID.test(id) || !at || Date.now() - at > 86_400_000) return null;
    return id;
  } catch {
    return null;
  }
}
