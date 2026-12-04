"use client";

import { useEffect, useState } from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { toast } from "@/components/shared/toast";
import { CATEGORY_LABELS, EMAIL_CATEGORIES, type EmailCategory } from "@/lib/email/categories";

type Column = "email_enabled" | `email_${EmailCategory}`;
type Prefs = Record<Column, boolean>;

const COLUMNS: Column[] = ["email_enabled", ...EMAIL_CATEGORIES.map((c) => `email_${c}` as const)];
const DEFAULTS = Object.fromEntries(COLUMNS.map((c) => [c, true])) as Prefs;

function Toggle({ on, label, disabled, onChange }: { on: boolean; label: string; disabled?: boolean; onChange: () => void }) {
  return (
    <button
      type="button"
      onClick={onChange}
      disabled={disabled}
      aria-label={label}
      aria-pressed={on}
      className={`w-11 h-6 rounded-full transition-all relative shrink-0 disabled:opacity-40 ${on ? "bg-primary" : "bg-white/10"}`}
    >
      <div className={`w-5 h-5 rounded-full transition-all absolute top-0.5 ${on ? "left-[22px] bg-black" : "left-0.5 bg-white/40"}`} />
    </button>
  );
}

/**
 * Email notification switches, stored in notification_preferences (RLS: a
 * user can read and change only their own row, and only these columns).
 */
export function EmailPreferences({ profileId }: { profileId: string | null }) {
  const [prefs, setPrefs] = useState<Prefs>(DEFAULTS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<Column | null>(null);

  useEffect(() => {
    if (!profileId) return;
    let cancelled = false;
    (async () => {
      const supabase = getSupabaseBrowserClient();
      const { data, error } = await supabase
        .from("notification_preferences")
        .select(COLUMNS.join(", "))
        .eq("user_id", profileId)
        .maybeSingle();
      if (cancelled) return;
      if (error) toast.error("Could not load your email settings.");
      if (data) setPrefs({ ...DEFAULTS, ...(data as unknown as Partial<Prefs>) });
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [profileId]);

  const update = async (column: Column) => {
    if (!profileId || saving) return;
    const next = { ...prefs, [column]: !prefs[column] };
    setPrefs(next);
    setSaving(column);
    const supabase = getSupabaseBrowserClient();
    // Update first (clients may not change user_id, so no upsert); insert only
    // if the row is missing.
    const { data: updated, error: updateError } = await supabase
      .from("notification_preferences")
      .update({ [column]: next[column] })
      .eq("user_id", profileId)
      .select("user_id");
    let error = updateError;
    if (!error && (!updated || updated.length === 0)) {
      ({ error } = await supabase.from("notification_preferences").insert({ user_id: profileId, ...next }));
    }
    setSaving(null);
    if (error) {
      setPrefs(prefs);
      toast.error("Could not save. Please try again.");
      return;
    }
    toast.success("Email settings saved.");
  };

  const rows: { column: Column; label: string; description: string }[] = EMAIL_CATEGORIES.map((c) => ({
    column: `email_${c}` as const,
    ...CATEGORY_LABELS[c],
  }));

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between p-4 bg-white/[0.04] border border-white/10 rounded-xl">
        <div>
          <div className="text-sm font-semibold text-white">Email notifications</div>
          <div className="text-xs text-on-surface-variant">
            Master switch. Turn off to stop all email from AlloySphere except sign-in and security emails.
          </div>
        </div>
        <Toggle
          on={prefs.email_enabled}
          label="Toggle all email notifications"
          disabled={loading || saving !== null}
          onChange={() => update("email_enabled")}
        />
      </div>

      {rows.map((row) => (
        <div
          key={row.column}
          className={`flex items-center justify-between p-4 bg-white/[0.02] border border-white/5 rounded-xl ${prefs.email_enabled ? "" : "opacity-50"}`}
        >
          <div>
            <div className="text-sm font-medium text-white">{row.label}</div>
            <div className="text-xs text-on-surface-variant">{row.description}</div>
          </div>
          <Toggle
            on={prefs.email_enabled && prefs[row.column]}
            label={`Toggle ${row.label} emails`}
            disabled={loading || saving !== null || !prefs.email_enabled}
            onChange={() => update(row.column)}
          />
        </div>
      ))}
      <p className="text-xs text-on-surface-variant">
        In-app notifications are not affected. Every email also has a one-click unsubscribe link.
      </p>
    </div>
  );
}
