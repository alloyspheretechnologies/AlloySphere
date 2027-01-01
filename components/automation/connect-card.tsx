"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "@/components/shared/toast";
import { automationService, type AiConnection } from "@/lib/services/automation.service";

function Copyable({ text, label }: { text: string; label: string }) {
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Copied.");
    } catch {
      toast.error("Could not copy. Select the text and copy it instead.");
    }
  };
  return (
    <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-surface-container px-3 py-2">
      <code className="flex-1 min-w-0 text-xs sm:text-sm text-white break-all">{text}</code>
      <button type="button" onClick={copy} aria-label={`Copy ${label}`} className="shrink-0 px-3 py-1 rounded-lg bg-white/10 text-xs font-semibold text-white hover:bg-white/20">
        Copy
      </button>
    </div>
  );
}

const APPS = [
  { id: "claude", label: "Claude" },
  { id: "claude-code", label: "Claude Code" },
  { id: "chatgpt", label: "ChatGPT" },
  { id: "codex", label: "Codex" },
  { id: "grok", label: "Grok" },
  { id: "grok-bot", label: "Grok Bot" },
  { id: "other", label: "Another AI" },
] as const;

const EXAMPLES: Record<string, string[]> = {
  founder: [
    "Draft an AlloySphere update about the pilot we signed this week.",
    "Review my applicants for the frontend role and draft replies.",
    "Find three investors who fit us and draft a pitch to each.",
    "Read our startup page and suggest a clearer description.",
  ],
  talent: [
    "Find AlloySphere roles that match my skills.",
    "Read the top three and tell me what I am missing for each.",
    "Draft an application for the one that fits me best.",
    "Read my profile and suggest a better headline and About.",
  ],
  investor: [
    "Write a report for every new pitch on AlloySphere.",
    "Read this startup's deck and list what is missing.",
    "Find startups that fit my thesis and are raising now.",
    "Suggest a clearer version of my investment thesis.",
  ],
};

const LEAD: Record<string, string> = {
  founder: "Pick the AI you already use. It works with your own account there, and takes about a minute.",
  talent: "Pick the AI you already use. It finds roles and drafts applications for you to approve.",
  investor: "Pick the AI you already use. It reads your pitches and the decks shared with you, and saves reports only you can see.",
};

const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });

/** How a person connects the AI they use, and the apps already connected. */
export function ConnectCard({ role }: { role: string }) {
  const [app, setApp] = useState<(typeof APPS)[number]["id"]>("claude");
  const [url, setUrl] = useState<string | null>(null);
  const [connections, setConnections] = useState<AiConnection[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    automationService.listConnections().then(({ data, error: e }) => {
      if (data) {
        setUrl(data.url);
        setConnections(data.connections);
      } else setError(e);
    });
  }, []);

  const disconnect = async (c: AiConnection) => {
    if (!confirm(`Disconnect ${c.name}? It will stop working right away. Drafts it already made stay here.`)) return;
    const { error: e } = await automationService.disconnect(c.id);
    if (e) return toast.error(e);
    setConnections((prev) => prev.filter((x) => x.id !== c.id));
    toast.success(`${c.name} is disconnected.`);
  };

  return (
    <section className="glass-panel rounded-2xl border border-white/10 p-5 sm:p-6 space-y-5">
      <div>
        <h2 className="text-lg font-bold text-white">Connect your AI</h2>
        <p className="text-sm text-on-surface-variant mt-1">{LEAD[role] ?? LEAD.talent}</p>
      </div>

      {error ? (
        <p role="alert" className="text-sm text-red-300">{error}</p>
      ) : !url ? (
        <div className="h-24 rounded-xl bg-white/5 animate-pulse" />
      ) : (
        <>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Choose your AI app">
            {APPS.map((a) => (
              <button
                key={a.id}
                type="button"
                aria-pressed={app === a.id}
                onClick={() => setApp(a.id)}
                className={`px-4 py-2 rounded-xl text-sm font-medium border ${
                  app === a.id ? "bg-graphite text-cloud border-graphite" : "border-white/10 bg-white/5 text-on-surface-variant hover:text-white"
                }`}
              >
                {a.label}
              </button>
            ))}
          </div>
          <ol className="space-y-3 text-sm text-on-surface-variant list-decimal pl-5">
            {app === "claude" && (
              <>
                <li>In Claude, open Customize, then Connectors, and choose Add custom connector. The Free plan allows one. On Team and Enterprise plans, an Owner adds it.</li>
                <li className="space-y-2">
                  <span>Name it AlloySphere and paste this address:</span>
                  <Copyable text={url} label="connector address" />
                </li>
                <li>Choose Connect, then Allow on the AlloySphere page that opens.</li>
              </>
            )}
            {app === "claude-code" && (
              <>
                <li className="space-y-2">
                  <span>Run this in your terminal:</span>
                  <Copyable text={`claude mcp add --transport http alloysphere ${url}`} label="Claude Code command" />
                </li>
                <li>In Claude Code, type /mcp, pick alloysphere and sign in. Choose Allow on the page that opens.</li>
              </>
            )}
            {app === "chatgpt" && (
              <>
                <li>
                  Check your plan first. OpenAI lets ChatGPT save here only on Business, Enterprise and Edu plans. On Pro it can read but not save. If you
                  don&apos;t see the option below, your plan doesn&apos;t have it: use another AI from this list.
                </li>
                <li>On chatgpt.com, open Plugins, choose the plus button, then Add custom MCP server.</li>
                <li className="space-y-2">
                  <span>Name it AlloySphere and paste this address under Connection:</span>
                  <Copyable text={url} label="connector address" />
                </li>
                <li>Choose Create as a plugin, sign in, then choose Allow on the AlloySphere page that opens. On Business, Enterprise and Edu plans, an admin may need to add it.</li>
              </>
            )}
            {app === "grok" && (
              <>
                <li>Open grok.com/connectors, choose New Connector, then Custom.</li>
                <li className="space-y-2">
                  <span>Paste this address:</span>
                  <Copyable text={url} label="connector address" />
                </li>
                <li>Sign in, then choose Allow on the AlloySphere page that opens.</li>
              </>
            )}
            {app === "grok-bot" && (
              <>
                <li className="space-y-2">
                  <span>Send this to your Grok Bot:</span>
                  <Copyable text={`Add a custom MCP server called alloysphere at ${url}`} label="Grok Bot message" />
                </li>
                <li>Confirm the address, then choose Authorize on the card it posts.</li>
                <li>Choose Allow on the AlloySphere page that opens. Grok Bot signs in through Cursor, so the page may say Cursor and www.cursor.com.</li>
              </>
            )}
            {app === "other" && (
              <>
                <li className="space-y-2">
                  <span>In your AI app, add a remote MCP server (some apps call it a connector or plugin) with this address:</span>
                  <Copyable text={url} label="connector address" />
                </li>
                <li>Choose OAuth if it asks how to sign in, then choose Allow on the AlloySphere page that opens.</li>
              </>
            )}
            {app === "codex" && (
              <>
                <li className="space-y-2">
                  <span>Run these in your terminal:</span>
                  <Copyable text={`codex mcp add alloysphere --url ${url}`} label="Codex command" />
                  <Copyable text="codex mcp login alloysphere" label="Codex sign-in command" />
                </li>
                <li>Choose Allow on the AlloySphere page that opens.</li>
              </>
            )}
            <li>
              Then ask, for example:
              <ul className="mt-1 space-y-1">
                {(EXAMPLES[role] ?? EXAMPLES.talent).map((e) => (
                  <li key={e} className="text-white">&ldquo;{e}&rdquo;</li>
                ))}
              </ul>
            </li>
          </ol>
          <p className="text-xs text-on-surface-variant">
            Your AI app gets what you ask it to read, under its maker&apos;s terms. Check its privacy settings first, especially for other people&apos;s
            applications or pitch decks. See the <Link href="/terms#connected-ai" className="underline hover:text-white">terms for connected AI apps</Link>.
          </p>
        </>
      )}

      {connections.length > 0 && (
        <div className="border-t border-white/5 pt-4">
          <h3 className="text-sm font-semibold text-white mb-2">Connected</h3>
          <ul className="space-y-2">
            {connections.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-3 text-sm">
                <span className="min-w-0">
                  <span className="text-white break-words">{c.name}</span>
                  <span className="text-on-surface-variant">, {c.last_used_at ? `last used ${day(c.last_used_at)}` : `added ${day(c.created_at)}`}</span>
                </span>
                <button type="button" onClick={() => disconnect(c)} className="shrink-0 px-3 py-1.5 rounded-lg border border-white/10 text-xs font-semibold text-on-surface-variant hover:text-red-300">
                  Disconnect
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
