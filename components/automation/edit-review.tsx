"use client";

import { EDIT_FIELDS, showValue, type EditField, type EditKind, type RemoveKind } from "@/lib/automation/edits";
import { FIELD, LABEL } from "./draft-fields";

type Payload = Record<string, unknown>;
const record = (v: unknown) => (v && typeof v === "object" ? (v as Payload) : {});
const BOX = "rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-on-surface-variant whitespace-pre-wrap break-words";

function NewValue({ id, field, value, onChange }: { id: string; field: EditField; value: unknown; onChange: (v: unknown) => void }) {
  const text = value === null || value === undefined ? "" : String(value);
  switch (field.type) {
    case "area":
      return <textarea id={id} className={`${FIELD} resize-y`} rows={Math.min(14, Math.max(4, Math.ceil(text.length / 55)))} maxLength={field.max} value={text} onChange={(e) => onChange(e.target.value)} />;
    case "text":
      return <input id={id} className={FIELD} maxLength={field.max} value={text} onChange={(e) => onChange(e.target.value)} />;
    case "number":
      return (
        <input id={id} className={FIELD} type="number" min={0} inputMode="numeric" value={text} onChange={(e) => onChange(e.target.value === "" ? null : Math.round(Number(e.target.value)))} />
      );
    case "yesno":
      return (
        <select id={id} className={FIELD} value={value ? "yes" : "no"} onChange={(e) => onChange(e.target.value === "yes")}>
          <option value="yes">Yes</option>
          <option value="no">No</option>
        </select>
      );
    case "select":
      return (
        <select id={id} className={FIELD} value={text} onChange={(e) => onChange(e.target.value)}>
          {field.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      );
    case "list": {
      const list = Array.isArray(value) ? (value as string[]) : [];
      if (!field.options) {
        return <input id={id} className={FIELD} defaultValue={list.join(", ")} onChange={(e) => onChange(e.target.value.split(",").map((s) => s.trim()).filter(Boolean))} />;
      }
      return (
        <div id={id} role="group" aria-label={field.label} className="flex flex-wrap gap-2">
          {field.options.map((o) => {
            const on = list.includes(o.value);
            return (
              <button
                key={o.value} type="button" aria-pressed={on}
                onClick={() => onChange(on ? list.filter((v) => v !== o.value) : [...list, o.value])}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border ${on ? "bg-graphite text-cloud border-graphite" : "bg-white/5 border-white/10 text-on-surface-variant hover:border-white/20"}`}
              >
                {o.label}
              </button>
            );
          })}
        </div>
      );
    }
  }
}

/** Old and new text side by side. The person can edit the new text, or keep the old one. */
export function EditReview({ id, kind, payload, onChange }: { id: string; kind: EditKind; payload: Payload; onChange: (next: Payload) => void }) {
  const changes = record(payload.changes);
  const before = record(payload.before);
  const fields = EDIT_FIELDS[kind].filter((f) => f.key in changes);
  const keep = (key: string) => onChange({ ...payload, changes: Object.fromEntries(Object.entries(changes).filter(([k]) => k !== key)) });

  return (
    <div className="space-y-5">
      {kind === "role_edit" && <p className="text-sm text-on-surface-variant">Role: <span className="text-white font-medium">{String(payload.role_title ?? "")}</span></p>}
      {fields.map((f) => (
        <div key={f.key} role="group" aria-label={f.label} className="min-w-0">
          <div className="flex items-baseline justify-between gap-3 mb-2">
            <h4 className="text-sm font-semibold text-white">{f.label}</h4>
            {fields.length > 1 && (
              <button type="button" onClick={() => keep(f.key)} aria-label={`Keep the current ${f.label.toLowerCase()}`} className="text-xs font-medium text-on-surface-variant underline underline-offset-4 hover:text-white">
                Keep what I have
              </button>
            )}
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div className="min-w-0">
              <p className={LABEL}>Now</p>
              <div className={BOX}>{showValue(f, before[f.key]) || <em>Empty</em>}</div>
            </div>
            <div className="min-w-0">
              <label htmlFor={`${id}-${f.key}`} className={LABEL}>After you approve</label>
              <NewValue id={`${id}-${f.key}`} field={f} value={changes[f.key]} onChange={(v) => onChange({ ...payload, changes: { ...changes, [f.key]: v } })} />
            </div>
          </div>
        </div>
      ))}
      {kind === "update_edit" && <p className="text-xs text-on-surface-variant">If you also posted this in the community, that post changes too.</p>}
    </div>
  );
}

/** What will be gone, in full, before the person agrees. */
export function RemovalReview({ kind, payload, onChange }: { kind: RemoveKind; payload: Payload; onChange: (next: Payload) => void }) {
  const before = record(payload.before);
  const applications = Number(payload.applications ?? 0);
  return (
    <div className="space-y-3">
      <div className={BOX}>
        <p className="font-semibold text-white">{String(before.title ?? "")}</p>
        {before.content ? <p className="mt-2">{String(before.content)}</p> : null}
      </div>
      {kind === "role_delete" ? (
        <p className="text-sm text-red-200">
          {applications > 0
            ? `Its ${applications === 1 ? "application is" : `${applications} applications are`} deleted too, and anyone still waiting is told the role was removed. To keep them, discard this and close the role instead.`
            : "Nobody has applied to it."}{" "}
          This can&apos;t be undone.
        </p>
      ) : (
        <>
          <label className="flex items-start gap-3 text-sm text-on-surface-variant cursor-pointer">
            <input type="checkbox" className="mt-0.5 h-4 w-4 accent-white" checked={Boolean(payload.also_remove_post)} onChange={(e) => onChange({ ...payload, also_remove_post: e.target.checked })} />
            <span>Also delete my community post with the same text, and its comments</span>
          </label>
          <p className="text-sm text-red-200">This can&apos;t be undone.</p>
        </>
      )}
    </div>
  );
}
