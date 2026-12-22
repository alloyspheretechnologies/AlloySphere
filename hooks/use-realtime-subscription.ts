"use client";

import { useEffect, useRef } from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { RealtimeChannel } from "@supabase/supabase-js";

interface SubscriptionOptions {
  table: string;
  schema?: string;
  event?: "INSERT" | "UPDATE" | "DELETE" | "*";
  filter?: string;
  onData: (payload: any) => void;
  /** Nothing is subscribed until this is true. */
  enabled?: boolean;
}

type Listener = (payload: any) => void;

// One channel per question asked of the database, shared by every component
// that asks it. Supabase refuses new handlers on a joined channel, so the
// channel has one handler that passes each change to the current listeners.
const active = new Map<string, { channel: RealtimeChannel; listeners: Set<Listener> }>();
let opened = 0;

/** Calls `onData` for each database change the signed-in person may see. */
export function useRealtimeSubscription({ table, schema = "public", event = "*", filter, onData, enabled = true }: SubscriptionOptions) {
  const onDataRef = useRef(onData);
  useEffect(() => {
    onDataRef.current = onData;
  }, [onData]);

  useEffect(() => {
    if (!enabled) return;

    const supabase = getSupabaseBrowserClient();
    const key = [schema, table, event, filter ?? ""].join(":");
    const listener: Listener = (payload) => onDataRef.current(payload);

    let entry = active.get(key);
    if (entry) {
      entry.listeners.add(listener);
    } else {
      const listeners = new Set<Listener>([listener]);
      // A new name each time: the last channel for this key may still be closing.
      const channel = supabase
        .channel(`${key}#${++opened}`)
        .on("postgres_changes", { event: event as "*", schema, table, filter }, (payload) => listeners.forEach((l) => l(payload)))
        .subscribe((status, err) => {
          if (status === "CHANNEL_ERROR") console.error(`[Realtime] Error in ${key}:`, err);
        });
      entry = { channel, listeners };
      active.set(key, entry);
    }

    const joined = entry;
    return () => {
      joined.listeners.delete(listener);
      if (joined.listeners.size === 0) {
        active.delete(key);
        supabase.removeChannel(joined.channel);
      }
    };
  }, [table, schema, event, filter, enabled]);
}
