"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { toast } from "@/components/shared/toast";
import { AiBioHelper } from "./ai-bio-helper";
import { AiErrorNote, AiLoading, AiResult } from "./ai-result";
import { AiUsageNote } from "./ai-usage-note";
import { useAiAssist, type AiAssistRequest } from "./use-ai-assist";

interface Profile {
  id: string;
  user_id: string;
  role: string;
  name: string | null;
  headline: string | null;
  bio: string | null;
  skills: string[] | null;
  onboarding_complete: boolean | null;
}

interface Option {
  value: string;
  label: string;
}

const field =
  "w-full bg-surface-container-high border border-white/10 rounded-xl p-3 text-sm text-white focus:border-white/40 focus:outline-none";

function Card({ icon, title, description, children }: { icon: string; title: string; description: string; children: ReactNode }) {
  return (
    <section className="glass-panel rounded-2xl border border-white/10 p-5 space-y-4">
      <div>
        <h2 className="text-base font-bold text-white flex items-center gap-2">
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
            {icon}
          </span>
          {title}
        </h2>
        <p className="text-xs text-on-surface-variant mt-1">{description}</p>
      </div>
      {children}
    </section>
  );
}

/** A run button plus its result, each tool with its own state. */
function Runner({
  label,
  getRequest,
  disabledReason,
  extra,
}: {
  label: string;
  getRequest: () => AiAssistRequest | null;
  disabledReason?: string | null;
  extra?: ReactNode;
}) {
  const { text, error, loading, run, reset } = useAiAssist();
  const go = () => {
    const req = getRequest();
    if (req) void run(req);
  };
  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={go}
        disabled={loading || Boolean(disabledReason)}
        title={disabledReason ?? undefined}
        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-on-primary text-sm font-semibold hover:bg-primary/90 disabled:opacity-50"
      >
        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
          auto_awesome
        </span>
        {loading ? "Working…" : label}
      </button>
      {disabledReason && <p className="text-xs text-on-surface-variant">{disabledReason}</p>}
      {loading && <AiLoading />}
      {error && <AiErrorNote error={error} />}
      {text && !loading && (
        <>
          <AiResult text={text} onRegenerate={go} onClose={reset} />
          {extra}
        </>
      )}
    </div>
  );
}

function StartupSelect({ options, value, onChange, label }: { options: Option[]; value: string; onChange: (v: string) => void; label: string }) {
  return (
    <label className="block space-y-1">
      <span className="text-xs text-on-surface-variant">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} className={field}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function ProfileCard({ profile, onSaved }: { profile: Profile; onSaved: (p: Profile) => void }) {
  const [headline, setHeadline] = useState(profile.headline ?? "");
  const [bio, setBio] = useState(profile.bio ?? "");
  const [saving, setSaving] = useState(false);
  const dirty = headline !== (profile.headline ?? "") || bio !== (profile.bio ?? "");

  const save = async () => {
    setSaving(true);
    const { data, error } = await getSupabaseBrowserClient()
      .from("profiles")
      .update({ headline: headline.trim() || null, bio: bio.trim() || null })
      .eq("user_id", profile.user_id)
      .select("headline, bio")
      .single();
    setSaving(false);
    if (error) {
      toast.error("Could not save your profile. Please try again.");
      return;
    }
    toast.success("Profile updated.");
    onSaved({ ...profile, ...data });
  };

  return (
    <Card
      icon="badge"
      title="Improve my profile"
      description={
        profile.role === "investor"
          ? "A clear headline and bio help founders decide to pitch you."
          : profile.role === "founder"
            ? "Investors and future teammates read your profile before your startup."
            : "Founders skim profiles in seconds. Make yours specific."
      }
    >
      <label className="block space-y-1">
        <span className="text-xs text-on-surface-variant">Headline</span>
        <input value={headline} maxLength={200} onChange={(e) => setHeadline(e.target.value)} className={field} />
      </label>
      <label className="block space-y-1">
        <span className="text-xs text-on-surface-variant">Bio</span>
        <textarea value={bio} maxLength={2000} onChange={(e) => setBio(e.target.value)} className={`${field} min-h-[100px] resize-y`} />
      </label>
      <AiBioHelper
        headline={headline}
        bio={bio}
        skills={(profile.skills ?? []).join(", ")}
        onHeadline={setHeadline}
        onBio={setBio}
      />
      {dirty && (
        <button
          type="button"
          onClick={save}
          disabled={saving}
          className="px-4 py-2 rounded-xl bg-white/10 border border-white/10 text-sm font-semibold text-white hover:bg-white/20 disabled:opacity-50"
        >
          {saving ? "Saving…" : "Save profile"}
        </button>
      )}
    </Card>
  );
}

function FounderTools({ profile }: { profile: Profile }) {
  const [startups, setStartups] = useState<Option[] | null>(null);
  const [slug, setSlug] = useState("");
  const [pitchNotes, setPitchNotes] = useState("");
  const [title, setTitle] = useState("");
  const [skills, setSkills] = useState("");
  const [jobNotes, setJobNotes] = useState("");

  useEffect(() => {
    getSupabaseBrowserClient()
      .from("startups")
      .select("name, slug")
      .eq("owner_id", profile.id)
      .order("created_at", { ascending: true })
      .then(({ data }) => {
        const opts = (data ?? []).map((s) => ({ value: s.slug as string, label: s.name as string }));
        setStartups(opts);
        if (opts[0]) setSlug(opts[0].value);
      });
  }, [profile.id]);

  if (startups === null) return <AiLoading label="Loading your startups…" />;

  const noStartup = startups.length === 0 ? "Create your startup profile first." : null;

  return (
    <>
      {noStartup ? (
        <div className="glass-panel rounded-2xl border border-white/10 p-5 text-sm text-on-surface-variant">
          The pitch and investor-readiness tools work from your startup profile.{" "}
          <Link href="/startup/create" className="font-semibold text-white underline">
            Create your startup
          </Link>{" "}
          to use them.
        </div>
      ) : (
        startups.length > 1 && <StartupSelect label="Startup" options={startups} value={slug} onChange={setSlug} />
      )}

      <Card
        icon="fact_check"
        title="Investor-readiness review"
        description="A candid score out of 10, the gaps investors will notice first, and three things to fix this week."
      >
        <Runner
          label="Review my startup"
          disabledReason={noStartup}
          getRequest={() => ({ task: "investor_readiness", startupSlug: slug })}
        />
      </Card>

      <Card
        icon="campaign"
        title="Draft my pitch"
        description="A one-liner, a 60-word elevator pitch and a 150-word investor summary, written from your profile."
      >
        <label className="block space-y-1">
          <span className="text-xs text-on-surface-variant">Anything to add? Traction, users, revenue, your ask (optional)</span>
          <textarea
            value={pitchNotes}
            maxLength={1500}
            onChange={(e) => setPitchNotes(e.target.value)}
            placeholder="e.g. 120 beta users from 3 colleges, raising ₹50L pre-seed"
            className={`${field} min-h-[80px] resize-y`}
          />
        </label>
        <Runner
          label="Draft pitch"
          disabledReason={noStartup}
          getRequest={() => ({ task: "pitch_summary", startupSlug: slug, notes: pitchNotes })}
        />
      </Card>

      <Card icon="work" title="Write a job description" description="Turn a role title into a clear, honest job post that early-career builders want to apply to.">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block space-y-1">
            <span className="text-xs text-on-surface-variant">Role title</span>
            <input value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} placeholder="Founding Backend Engineer" className={field} />
          </label>
          <label className="block space-y-1">
            <span className="text-xs text-on-surface-variant">Key skills (optional)</span>
            <input value={skills} maxLength={400} onChange={(e) => setSkills(e.target.value)} placeholder="Node.js, PostgreSQL" className={field} />
          </label>
        </div>
        <label className="block space-y-1">
          <span className="text-xs text-on-surface-variant">Notes (optional)</span>
          <textarea
            value={jobNotes}
            maxLength={1500}
            onChange={(e) => setJobNotes(e.target.value)}
            placeholder="What will they build in the first 3 months? Stipend or equity?"
            className={`${field} min-h-[70px] resize-y`}
          />
        </label>
        <Runner
          label="Draft job description"
          disabledReason={title.trim().length < 2 ? "Add a role title first." : null}
          getRequest={() => ({ task: "job_description", title, skills, notes: jobNotes })}
          extra={
            <Link href="/workspace/recruitment" className="inline-block text-xs font-semibold text-white underline">
              Post a role in Hiring
            </Link>
          }
        />
      </Card>
    </>
  );
}

function TalentTools() {
  const [roles, setRoles] = useState<Option[] | null>(null);
  const [roleId, setRoleId] = useState("");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    getSupabaseBrowserClient()
      .from("opportunity_listing_view")
      .select("id, title, startup_name")
      .eq("status", "open")
      .order("created_at", { ascending: false })
      .limit(100)
      .then(({ data }) => {
        const opts = (data ?? []).map((r) => ({ value: r.id as string, label: `${r.title} · ${r.startup_name ?? "Startup"}` }));
        setRoles(opts);
        if (opts[0]) setRoleId(opts[0].value);
      });
  }, []);

  return (
    <Card
      icon="edit_note"
      title="Draft an application note"
      description="A short, genuine note that links your real skills to what the role needs. Paste it when you apply."
    >
      {roles === null ? (
        <AiLoading label="Loading open roles…" />
      ) : roles.length === 0 ? (
        <p className="text-sm text-on-surface-variant">No open roles right now.</p>
      ) : (
        <>
          <StartupSelect label="Role" options={roles} value={roleId} onChange={setRoleId} />
          <label className="block space-y-1">
            <span className="text-xs text-on-surface-variant">Anything the founder should know? (optional)</span>
            <textarea
              value={notes}
              maxLength={1500}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. built a RAG chatbot for my college fest, available from January"
              className={`${field} min-h-[70px] resize-y`}
            />
          </label>
          <Runner
            label="Draft my note"
            getRequest={() => (roleId ? { task: "application_note", opportunityId: roleId, notes } : null)}
            extra={
              <Link href="/jobs" className="inline-block text-xs font-semibold text-white underline">
                Go to Opportunities to apply
              </Link>
            }
          />
        </>
      )}
    </Card>
  );
}

function InvestorTools() {
  const [startups, setStartups] = useState<Option[] | null>(null);
  const [slug, setSlug] = useState("");

  useEffect(() => {
    getSupabaseBrowserClient()
      .from("startups")
      .select("name, slug, stage")
      .eq("status", "active")
      .order("created_at", { ascending: false })
      .limit(200)
      .then(({ data }) => {
        const opts = (data ?? []).map((s) => ({
          value: s.slug as string,
          label: s.stage ? `${s.name} · ${String(s.stage).replace("_", " ")}` : (s.name as string),
        }));
        setStartups(opts);
        if (opts[0]) setSlug(opts[0].value);
      });
  }, []);

  return (
    <Card
      icon="summarize"
      title="Summarise a startup"
      description="A first-screen memo: what they do, signals so far, risks, and questions to ask the founder."
    >
      {startups === null ? (
        <AiLoading label="Loading startups…" />
      ) : startups.length === 0 ? (
        <p className="text-sm text-on-surface-variant">No startups to summarise yet.</p>
      ) : (
        <>
          <StartupSelect label="Startup" options={startups} value={slug} onChange={setSlug} />
          <Runner
            label="Summarise"
            getRequest={() => (slug ? { task: "startup_summary", startupSlug: slug } : null)}
            extra={
              <Link href={`/startup/${slug}`} className="inline-block text-xs font-semibold text-white underline">
                Open startup profile
              </Link>
            }
          />
        </>
      )}
    </Card>
  );
}

/** /assistant: every AI tool for the signed-in person's role in one place. */
export function AssistantHub() {
  const [profile, setProfile] = useState<Profile | null | undefined>(undefined);

  useEffect(() => {
    (async () => {
      const supabase = getSupabaseBrowserClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return setProfile(null);
      const { data } = await supabase
        .from("profiles")
        .select("id, user_id, role, name, headline, bio, skills, onboarding_complete")
        .eq("user_id", user.id)
        .maybeSingle();
      setProfile((data as Profile | null) ?? null);
    })().catch(() => setProfile(null));
  }, []);

  if (profile === undefined) {
    return (
      <div className="max-w-3xl mx-auto p-6">
        <AiLoading label="Loading…" />
      </div>
    );
  }

  if (!profile || !profile.onboarding_complete) {
    return (
      <div className="max-w-3xl mx-auto p-6 glass-panel rounded-2xl border border-white/10 text-sm text-on-surface-variant">
        {profile ? (
          <>
            Finish setting up your profile to use the AI assistant.{" "}
            <Link href="/onboarding" className="font-semibold text-white underline">
              Continue onboarding
            </Link>
          </>
        ) : (
          <>
            <Link href="/login" className="font-semibold text-white underline">
              Sign in
            </Link>{" "}
            to use the AI assistant.
          </>
        )}
      </div>
    );
  }

  const intro =
    profile.role === "founder"
      ? "Get investor-ready faster: review your profile, draft your pitch and write job posts."
      : profile.role === "investor"
        ? "Screen startups faster with a first-pass summary built from what founders share."
        : "Stand out to founders: sharpen your profile and write application notes that get replies.";

  return (
    <div className="w-full max-w-3xl mx-auto space-y-5 pb-12 animate-in fade-in">
      <header className="space-y-2">
        <h1 className="text-2xl md:text-3xl font-bold text-white flex items-center gap-2">
          <span className="material-symbols-outlined text-[28px]" aria-hidden="true">
            auto_awesome
          </span>
          AI Assistant
        </h1>
        <p className="text-sm text-on-surface-variant">{intro}</p>
        <AiUsageNote />
      </header>

      {profile.role === "founder" && <FounderTools profile={profile} />}
      {profile.role === "talent" && <TalentTools />}
      {profile.role === "investor" && <InvestorTools />}
      {profile.role === "admin" && (
        <>
          <InvestorTools />
          <TalentTools />
        </>
      )}

      <ProfileCard profile={profile} onSaved={setProfile} />

      <p className="text-[11px] text-on-surface-variant/70">
        The assistant only sees what you type here and what is on AlloySphere profiles you can already view. Drafts can be wrong, so check them before you use them.
      </p>
    </div>
  );
}
