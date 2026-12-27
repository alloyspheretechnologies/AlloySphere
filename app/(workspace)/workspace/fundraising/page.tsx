"use client";

import { Icon } from "@/components/ui/icon";
import { AppHeader } from "@/components/layout/app-header";
import { useEffect, useState } from "react";
import Link from "next/link";
import { profileService } from "@/lib/services/profile.service";
import { workflowService } from "@/lib/services/workflow.service";
import { startupService } from "@/lib/services/startup.service";
import { fundraisingService } from "@/lib/services/fundraising.service";
import { toast } from "@/components/shared/toast";
import { ReadinessCard } from "@/components/fundraising/investor-view";
import {
  INSTRUMENTS,
  ROUND_TYPES,
  formatMoney,
  investorReadiness,
  type ExtraMetric,
  type FundraisingCurrency,
  type StartupDocument,
  type StartupFundraising,
} from "@/lib/fundraising";

type FormState = {
  is_raising: boolean;
  round_type: string;
  instrument: string;
  currency: FundraisingCurrency;
  ask_amount: string;
  committed_amount: string;
  min_ticket: string;
  one_liner: string;
  traction_summary: string;
  use_of_funds: string;
  team_highlights: string;
  monthly_revenue: string;
  active_users: string;
  paying_customers: string;
  growth_rate_pct: string;
  runway_months: string;
  extra_metrics: ExtraMetric[];
  founded_year: string;
  location: string;
  visibility: "signed_in" | "investors";
};

const EMPTY: FormState = {
  is_raising: true,
  round_type: "",
  instrument: "",
  currency: "INR",
  ask_amount: "",
  committed_amount: "",
  min_ticket: "",
  one_liner: "",
  traction_summary: "",
  use_of_funds: "",
  team_highlights: "",
  monthly_revenue: "",
  active_users: "",
  paying_customers: "",
  growth_rate_pct: "",
  runway_months: "",
  extra_metrics: [],
  founded_year: "",
  location: "",
  visibility: "investors",
};

const str = (v: number | null | undefined) => (v === null || v === undefined ? "" : String(v));

function toForm(f: StartupFundraising | null): FormState {
  if (!f) return EMPTY;
  return {
    is_raising: f.is_raising,
    round_type: f.round_type ?? "",
    instrument: f.instrument ?? "",
    currency: f.currency,
    ask_amount: str(f.ask_amount),
    committed_amount: str(f.committed_amount),
    min_ticket: str(f.min_ticket),
    one_liner: f.one_liner ?? "",
    traction_summary: f.traction_summary ?? "",
    use_of_funds: f.use_of_funds ?? "",
    team_highlights: f.team_highlights ?? "",
    monthly_revenue: str(f.monthly_revenue),
    active_users: str(f.active_users),
    paying_customers: str(f.paying_customers),
    growth_rate_pct: str(f.growth_rate_pct),
    runway_months: str(f.runway_months),
    extra_metrics: f.extra_metrics ?? [],
    founded_year: str(f.founded_year),
    location: f.location ?? "",
    visibility: f.visibility,
  };
}

/** Parses a number field; '' becomes null. Returns undefined when invalid. */
function num(v: string, { int = false, min = 0 }: { int?: boolean; min?: number | null } = {}): number | null | undefined {
  const t = v.replace(/,/g, "").trim();
  if (!t) return null;
  const n = Number(t);
  if (!Number.isFinite(n)) return undefined;
  if (min !== null && n < min) return undefined;
  return int ? Math.round(n) : n;
}

const inputCls =
  "w-full bg-surface-container-high border border-white/10 rounded-xl p-3 text-sm text-white focus:border-white/40 focus:outline-none";
const labelCls = "text-sm text-on-surface-variant font-medium";

export default function FundraisingSettingsPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [startup, setStartup] = useState<any>(null);
  const [canEdit, setCanEdit] = useState(false);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [saved, setSaved] = useState<StartupFundraising | null>(null);
  const [documents, setDocuments] = useState<StartupDocument[]>([]);
  const [teamSize, setTeamSize] = useState(1);

  useEffect(() => {
    (async () => {
      try {
        const { data: prof } = await profileService.getCurrentProfile();
        if (!prof) return;
        const { startup: s, memberRole } = await workflowService.getWorkspaceContext(prof.id);
        if (!s) return;
        setStartup(s);
        setCanEdit(memberRole === "owner" || memberRole === "admin");
        const [f, docs, members] = await Promise.all([
          fundraisingService.get(s.id),
          fundraisingService.listDocuments(s.id),
          startupService.getMembers(s.id),
        ]);
        setSaved(f.data);
        setForm(toForm(f.data));
        setDocuments(docs.data);
        setTeamSize(Math.max(members.data?.length ?? 1, s.team_size || 1));
      } catch (e) {
        console.error(e);
        toast.error("Couldn't load your investor profile.");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((f) => ({ ...f, [key]: value }));

  const handleSave = async () => {
    if (!startup || saving) return;
    const numbers = {
      ask_amount: num(form.ask_amount),
      committed_amount: num(form.committed_amount),
      min_ticket: num(form.min_ticket),
      monthly_revenue: num(form.monthly_revenue),
      active_users: num(form.active_users, { int: true }),
      paying_customers: num(form.paying_customers, { int: true }),
      growth_rate_pct: num(form.growth_rate_pct, { min: -100 }),
      runway_months: num(form.runway_months, { int: true }),
      founded_year: num(form.founded_year, { int: true, min: 1990 }),
    };
    const NUMBER_LABELS: Record<keyof typeof numbers, string> = {
      ask_amount: "Raising",
      committed_amount: "Already committed",
      min_ticket: "Minimum ticket",
      monthly_revenue: "Monthly revenue",
      active_users: "Monthly active users",
      paying_customers: "Paying customers",
      growth_rate_pct: "Month-on-month growth",
      runway_months: "Runway",
      founded_year: "Founded",
    };
    const bad = Object.entries(numbers).find(([, v]) => v === undefined);
    if (bad) {
      toast.error(`Check "${NUMBER_LABELS[bad[0] as keyof typeof numbers]}": use a plain number.`);
      document.getElementById(bad[0])?.focus();
      return;
    }
    if (numbers.founded_year && numbers.founded_year > new Date().getFullYear()) {
      toast.error("Founded year can't be in the future.");
      return;
    }
    if (numbers.ask_amount && numbers.min_ticket && numbers.min_ticket > numbers.ask_amount) {
      toast.error("The minimum ticket can't be more than you are raising.");
      return;
    }
    if (numbers.ask_amount && numbers.committed_amount && numbers.committed_amount > numbers.ask_amount * 2) {
      toast.error("Committed amount looks larger than the round. Check both numbers.");
      return;
    }

    setSaving(true);
    const { data, error } = await fundraisingService.save(startup.id, {
      ...(numbers as Record<string, number | null>),
      is_raising: form.is_raising,
      round_type: form.round_type || null,
      instrument: form.instrument || null,
      currency: form.currency,
      one_liner: form.one_liner.trim() || null,
      traction_summary: form.traction_summary.trim() || null,
      use_of_funds: form.use_of_funds.trim() || null,
      team_highlights: form.team_highlights.trim() || null,
      extra_metrics: form.extra_metrics
        .map((m) => ({ label: m.label.trim().slice(0, 40), value: m.value.trim().slice(0, 40) }))
        .filter((m) => m.label && m.value)
        .slice(0, 6),
      location: form.location.trim() || null,
      visibility: form.visibility,
    });
    setSaving(false);
    if (error || !data) {
      console.error(error);
      toast.error("Couldn't save. Please check the fields and try again.");
      return;
    }
    setSaved(data);
    setForm(toForm(data));
    toast.success("Investor profile saved.");
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-8 h-8 border-2 border-white/20 border-t-white rounded-full animate-spin" />
      </div>
    );
  }

  if (!startup || !canEdit) {
    return (
      <div className="w-full max-w-[700px] mx-auto glass-panel p-8 rounded-2xl border border-white/10 text-center">
        <h1 className="text-xl font-bold text-white mb-2">Investor profile</h1>
        <p className="text-sm text-on-surface-variant mb-4">
          {startup ? "Only the startup owner and admins can edit the investor profile." : "Create your startup first, then add your round and metrics."}
        </p>
        {!startup && (
          <Link href="/startup/create" className="px-5 py-2 bg-primary text-on-primary rounded-xl text-sm font-semibold inline-block">Create startup</Link>
        )}
      </div>
    );
  }

  const readiness = investorReadiness({ startup, fundraising: saved, documents, teamSize });
  const sym = form.currency === "INR" ? "₹" : "$";
  const askPreview = num(form.ask_amount);

  return (
    <div className="w-full max-w-[900px] animate-in fade-in pb-12 space-y-6">
      <AppHeader
        title="Investor profile"
        lead="What investors see on the Fundraising tab of your startup page: your round, key metrics, traction and team."
        art="growth"
        className=""
      >
        <Link
          href={`/startup/${startup.slug}?tab=fundraising`}
          className="px-4 py-2 rounded-xl text-sm font-semibold bg-white/5 text-white border border-white/10 hover:bg-white/10 text-center"
        >
          Preview
        </Link>
      </AppHeader>

      <ReadinessCard {...readiness} />

      <section className="glass-panel p-5 sm:p-8 rounded-2xl border border-white/10 space-y-6">
        <h2 className="text-lg font-bold text-white">The round</h2>
        <label className="flex items-center gap-3 text-sm text-white cursor-pointer">
          <input type="checkbox" checked={form.is_raising} onChange={(e) => set("is_raising", e.target.checked)} />
          We are raising now
        </label>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="space-y-2">
            <label htmlFor="round_type" className={labelCls}>Round</label>
            <select id="round_type" value={form.round_type} onChange={(e) => set("round_type", e.target.value)} className={`${inputCls} appearance-none`}>
              <option value="">Select</option>
              {ROUND_TYPES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
            </select>
          </div>
          <div className="space-y-2">
            <label htmlFor="instrument" className={labelCls}>Instrument</label>
            <select id="instrument" value={form.instrument} onChange={(e) => set("instrument", e.target.value)} className={`${inputCls} appearance-none`}>
              <option value="">Select</option>
              {INSTRUMENTS.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
            </select>
          </div>
          <div className="space-y-2">
            <label htmlFor="currency" className={labelCls}>Currency</label>
            <select id="currency" value={form.currency} onChange={(e) => set("currency", e.target.value as FundraisingCurrency)} className={`${inputCls} appearance-none`}>
              <option value="INR">INR (₹)</option>
              <option value="USD">USD ($)</option>
            </select>
          </div>
          <div className="space-y-2">
            <label htmlFor="ask_amount" className={labelCls}>Raising ({sym})</label>
            <input id="ask_amount" inputMode="decimal" value={form.ask_amount} onChange={(e) => set("ask_amount", e.target.value)} className={inputCls} placeholder={form.currency === "INR" ? "20000000" : "250000"} />
            {askPreview ? <p className="text-xs text-on-surface-variant">{formatMoney(askPreview, form.currency)}</p> : null}
          </div>
          <div className="space-y-2">
            <label htmlFor="committed_amount" className={labelCls}>Already committed ({sym})</label>
            <input id="committed_amount" inputMode="decimal" value={form.committed_amount} onChange={(e) => set("committed_amount", e.target.value)} className={inputCls} />
          </div>
          <div className="space-y-2">
            <label htmlFor="min_ticket" className={labelCls}>Minimum ticket ({sym})</label>
            <input id="min_ticket" inputMode="decimal" value={form.min_ticket} onChange={(e) => set("min_ticket", e.target.value)} className={inputCls} />
          </div>
        </div>

        <div className="space-y-2">
          <label htmlFor="one_liner" className={labelCls}>One-line pitch</label>
          <input id="one_liner" maxLength={200} value={form.one_liner} onChange={(e) => set("one_liner", e.target.value)} className={inputCls} placeholder="We help college founders in India find their first 10 hires" />
        </div>
        <div className="space-y-2">
          <label htmlFor="use_of_funds" className={labelCls}>Use of funds</label>
          <textarea id="use_of_funds" maxLength={2000} value={form.use_of_funds} onChange={(e) => set("use_of_funds", e.target.value)} className={`${inputCls} min-h-[90px] resize-none`} placeholder="40% product team, 35% go-to-market in two cities, 25% runway buffer (18 months)" />
        </div>
      </section>

      <section className="glass-panel p-5 sm:p-8 rounded-2xl border border-white/10 space-y-6">
        <div>
          <h2 className="text-lg font-bold text-white">Key metrics</h2>
          <p className="text-xs text-on-surface-variant mt-1">Leave blank what doesn&apos;t apply yet. Investors see these as reported by you, with the date you last updated them.</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="space-y-2">
            <label htmlFor="monthly_revenue" className={labelCls}>Monthly revenue ({sym})</label>
            <input id="monthly_revenue" inputMode="decimal" value={form.monthly_revenue} onChange={(e) => set("monthly_revenue", e.target.value)} className={inputCls} />
          </div>
          <div className="space-y-2">
            <label htmlFor="active_users" className={labelCls}>Monthly active users</label>
            <input id="active_users" inputMode="numeric" value={form.active_users} onChange={(e) => set("active_users", e.target.value)} className={inputCls} />
          </div>
          <div className="space-y-2">
            <label htmlFor="paying_customers" className={labelCls}>Paying customers</label>
            <input id="paying_customers" inputMode="numeric" value={form.paying_customers} onChange={(e) => set("paying_customers", e.target.value)} className={inputCls} />
          </div>
          <div className="space-y-2">
            <label htmlFor="growth_rate_pct" className={labelCls}>Month-on-month growth (%)</label>
            <input id="growth_rate_pct" inputMode="decimal" value={form.growth_rate_pct} onChange={(e) => set("growth_rate_pct", e.target.value)} className={inputCls} />
          </div>
          <div className="space-y-2">
            <label htmlFor="runway_months" className={labelCls}>Runway (months)</label>
            <input id="runway_months" inputMode="numeric" value={form.runway_months} onChange={(e) => set("runway_months", e.target.value)} className={inputCls} />
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className={labelCls}>Other metrics (up to 6)</span>
            {form.extra_metrics.length < 6 && (
              <button type="button" onClick={() => set("extra_metrics", [...form.extra_metrics, { label: "", value: "" }])} className="text-xs text-white underline">
                Add metric
              </button>
            )}
          </div>
          {form.extra_metrics.map((m, i) => (
            <div key={i} className="flex gap-2">
              <input
                aria-label={`Metric ${i + 1} name`}
                maxLength={40}
                value={m.label}
                onChange={(e) => set("extra_metrics", form.extra_metrics.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))}
                className={inputCls}
                placeholder="Pilot customers"
              />
              <input
                aria-label={`Metric ${i + 1} value`}
                maxLength={40}
                value={m.value}
                onChange={(e) => set("extra_metrics", form.extra_metrics.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)))}
                className={inputCls}
                placeholder="3 signed LOIs"
              />
              <button
                type="button"
                aria-label={`Remove metric ${i + 1}`}
                onClick={() => set("extra_metrics", form.extra_metrics.filter((_, j) => j !== i))}
                className="px-3 text-on-surface-variant hover:text-red-400"
              >
                <Icon name="close" className="text-[18px]" />
              </button>
            </div>
          ))}
        </div>

        <div className="space-y-2">
          <label htmlFor="traction_summary" className={labelCls}>Traction</label>
          <textarea id="traction_summary" maxLength={2000} value={form.traction_summary} onChange={(e) => set("traction_summary", e.target.value)} className={`${inputCls} min-h-[100px] resize-none`} placeholder="Milestones so far: launches, pilots, partnerships, revenue, awards." />
        </div>
      </section>

      <section className="glass-panel p-5 sm:p-8 rounded-2xl border border-white/10 space-y-6">
        <h2 className="text-lg font-bold text-white">Team and company</h2>
        <div className="space-y-2">
          <label htmlFor="team_highlights" className={labelCls}>Why this team</label>
          <textarea id="team_highlights" maxLength={2000} value={form.team_highlights} onChange={(e) => set("team_highlights", e.target.value)} className={`${inputCls} min-h-[100px] resize-none`} placeholder="Founders' backgrounds, relevant experience, key hires." />
          <p className="text-xs text-on-surface-variant">
            Team members from your <Link href="/workspace/team" className="underline text-white">workspace team</Link> are listed automatically.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="space-y-2">
            <label htmlFor="location" className={labelCls}>Based in</label>
            <input id="location" maxLength={120} value={form.location} onChange={(e) => set("location", e.target.value)} className={inputCls} placeholder="Hyderabad, India" />
          </div>
          <div className="space-y-2">
            <label htmlFor="founded_year" className={labelCls}>Founded (year)</label>
            <input id="founded_year" inputMode="numeric" value={form.founded_year} onChange={(e) => set("founded_year", e.target.value)} className={inputCls} />
          </div>
        </div>
      </section>

      <section className="glass-panel p-5 sm:p-8 rounded-2xl border border-white/10 space-y-4">
        <h2 className="text-lg font-bold text-white">Who can see this</h2>
        {[
          { v: "investors" as const, title: "Investors only", body: "Members with an investor account see your round type, metrics and traction." },
          { v: "signed_in" as const, title: "Every signed-in member", body: "Also visible to founders and talent signed in to AlloySphere. Never shown to logged-out visitors or search engines." },
        ].map((o) => (
          <label key={o.v} className={`flex gap-3 p-4 rounded-xl border cursor-pointer ${form.visibility === o.v ? "border-white/30 bg-white/5" : "border-white/10"}`}>
            <input type="radio" name="visibility" checked={form.visibility === o.v} onChange={() => set("visibility", o.v)} className="mt-1" />
            <span>
              <span className="block text-sm font-semibold text-white">{o.title}</span>
              <span className="block text-xs text-on-surface-variant mt-0.5">{o.body}</span>
            </span>
          </label>
        ))}
        <p className="text-sm text-white">
          Whichever you pick, the amount, committed money, minimum ticket, instrument and use of funds show only to your team and to investors you approve in the{" "}
          <Link href="/workspace/data-room" className="underline">data room</Link>. Keep those out of your one-line pitch and traction text.
        </p>
        <p className="text-xs text-on-surface-variant">
          Your pitch deck and documents have their own access rules in the <Link href="/workspace/data-room" className="underline text-white">data room</Link>.
        </p>
      </section>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="w-full sm:w-auto px-8 py-3 bg-primary text-on-primary rounded-xl text-sm font-bold hover:bg-primary/90 transition-all disabled:opacity-50"
        >
          {saving ? "Saving..." : "Save investor profile"}
        </button>
      </div>
    </div>
  );
}
