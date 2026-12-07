"use client";

/** Remembers an invite link across sign-up and onboarding (localStorage). */
const KEY = "alloysphere_pending_invite";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function savePendingInvite(token: string) {
  try {
    if (UUID.test(token)) localStorage.setItem(KEY, JSON.stringify({ token, at: Date.now() }));
  } catch {
    /* storage off */
  }
}

export function takePendingInvite(): string | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    localStorage.removeItem(KEY);
    const { token, at } = JSON.parse(raw) as { token?: string; at?: number };
    // Only within a day of clicking the link.
    if (!token || !UUID.test(token) || !at || Date.now() - at > 86_400_000) return null;
    return token;
  } catch {
    return null;
  }
}
