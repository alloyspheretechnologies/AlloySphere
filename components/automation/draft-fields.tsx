"use client";

import { ROLE_TITLE_MAX } from "@/lib/talent/role-validation";
import type { EditKind, RemoveKind } from "@/lib/automation/edits";
import { COMMITMENTS, DECISIONS, UPDATE_TYPES, type ActionKind } from "@/lib/automation/types";

type Payload = Record<string, unknown>;
interface Props {
  id: string;
  kind: Exclude<ActionKind, EditKind | RemoveKind>;
  payload: Payload;
  onChange: (next: Payload) => void;
}

export const FIELD = "w-full bg-surface-container-high border border-white/10 rounded-xl px-3 py-2 text-sm text-white focus:border-white/40 focus:outline-none";
export const LABEL = "block text-xs font-medium text-on-surface-variant mb-1";
const str = (v: unknown) => (v === null || v === undefined ? "" : String(v));

/** The editable part of a draft. Everything that will be published or sent is shown in full. */
export function DraftFields({ id, kind, payload, onChange }: Props) {
  const set = (patch: Payload) => onChange({ ...payload, ...patch });
  const fid = (name: string) => `${id}-${name}`;

  const text = (name: string, label: string, max: number) => (
    <div>
      <label htmlFor={fid(name)} className={LABEL}>{label}</label>
      <input id={fid(name)} className={FIELD} maxLength={max} value={str(payload[name])} onChange={(e) => set({ [name]: e.target.value })} />
    </div>
  );
  const area = (name: string, label: string, max: number, rows = 6) => (
    <div>
      <label htmlFor={fid(name)} className={LABEL}>{label}</label>
      <textarea id={fid(name)} className={`${FIELD} resize-y`} rows={rows} maxLength={max} value={str(payload[name])} onChange={(e) => set({ [name]: e.target.value })} />
      <p className="text-xs text-on-surface-variant text-right mt-1">{str(payload[name]).length}/{max}</p>
    </div>
  );
  const select = (name: string, label: string, options: readonly { value: string; label: string }[]) => (
    <div>
      <label htmlFor={fid(name)} className={LABEL}>{label}</label>
      <select id={fid(name)} className={FIELD} value={str(payload[name])} onChange={(e) => set({ [name]: e.target.value })}>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  );
  const check = (name: string, label: string, patch: (on: boolean) => Payload = (on) => ({ [name]: on })) => (
    <label className="flex items-start gap-3 text-sm text-on-surface-variant cursor-pointer">
      <input type="checkbox" className="mt-0.5 h-4 w-4 accent-white" checked={Boolean(payload[name])} onChange={(e) => set(patch(e.target.checked))} />
      <span>{label}</span>
    </label>
  );
  const amount = (name: string, label: string) => (
    <div>
      <label htmlFor={fid(name)} className={LABEL}>{label}</label>
      <input
        id={fid(name)} className={FIELD} type="number" min={0} inputMode="numeric" value={str(payload[name])} disabled={Boolean(payload.unpaid)}
        onChange={(e) => set({ [name]: e.target.value === "" ? null : Math.round(Number(e.target.value)) })}
      />
    </div>
  );

  switch (kind) {
    case "startup_update":
      return (
        <div className="space-y-3">
          <div className="grid sm:grid-cols-[1fr_180px] gap-3">
            {text("title", "Title", 140)}
            {select("update_type", "Type", UPDATE_TYPES)}
          </div>
          {area("content", "Update", 4000)}
          {check("share_to_feed", "Also post it in the community feed")}
        </div>
      );
    case "job_post":
      return (
        <div className="space-y-3">
          <div className="grid sm:grid-cols-[1fr_180px] gap-3">
            {text("title", "Role title", ROLE_TITLE_MAX)}
            {select("commitment", "Type", COMMITMENTS)}
          </div>
          {area("description", "Description", 6000, 8)}
          <div>
            <label htmlFor={fid("skills")} className={LABEL}>Skills, separated by commas</label>
            <input
              id={fid("skills")} className={FIELD} defaultValue={((payload.required_skills as string[]) ?? []).join(", ")}
              onChange={(e) => set({ required_skills: e.target.value.split(",").map((s) => s.trim()).filter(Boolean) })}
            />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {text("location", "Location", 80)}
            {amount("salary_min", "Pay from (₹)")}
            {amount("salary_max", "Pay to (₹)")}
            {select("salary_period", "Per", [{ value: "month", label: "Month" }, { value: "year", label: "Year" }])}
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            {text("equity_range", "Equity (optional)", 60)}
            {text("experience_level", "Experience (optional)", 60)}
          </div>
          {check("unpaid", "This role is unpaid", (on) => (on ? { unpaid: true, salary_min: null, salary_max: null } : { unpaid: false }))}
        </div>
      );
    case "application_decision":
      return (
        <div className="space-y-3">
          <p className="text-sm text-on-surface-variant">
            <span className="text-white font-medium">{str(payload.applicant_name)}</span> applied for {str(payload.role_title)}.
          </p>
          {select("status", "Decision", DECISIONS)}
          {area("note", "Note to the applicant", 1000, 4)}
        </div>
      );
    case "investor_pitch":
      return (
        <div className="space-y-3">
          {Array.isArray(payload.fit) && payload.fit.length > 0 && (
            <ul className="text-xs text-on-surface-variant space-y-1">
              {(payload.fit as string[]).map((f) => <li key={f}>{f}</li>)}
            </ul>
          )}
          {area("message", `Note to ${str(payload.investor_name) || "the investor"}`, 1000)}
          {check("share_data_room", "Share my pitch deck and investor documents with them for 30 days. They may read these with an AI app they connected")}
        </div>
      );
    case "job_application":
      return (
        <div className="space-y-3">
          <p className="text-sm text-on-surface-variant">
            {str(payload.match_score)}% match
            {Array.isArray(payload.matched_skills) && payload.matched_skills.length > 0 && <>: {(payload.matched_skills as string[]).join(", ")}</>}.{" "}
            <a href={`/opportunities/${str(payload.opportunity_id)}`} target="_blank" rel="noopener noreferrer" className="text-primary underline">See the role</a>
          </p>
          {area("note", "Your note to the founder", 2000)}
        </div>
      );
  }
}
