"use client";

import { Icon } from "@/components/ui/icon";
import { AppHeader } from "@/components/layout/app-header";
import { Art } from "@/components/alloy/art";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { profileService } from "@/lib/services/profile.service";
import { workflowService } from "@/lib/services/workflow.service";
import { useRealtimeSubscription } from "@/hooks/use-realtime-subscription";
import { useLiveRefresh } from "@/hooks/use-live-refresh";
import { OptimizedImage } from "@/components/shared/optimized-image";
import { ProfileLink } from "@/components/shared/profile-link";
import { ReportButton } from "@/components/shared/report-button";
import { toast } from "@/components/shared/toast";

interface Participant {
  user_id: string;
  last_read_at: string | null;
  profile: { id: string; name: string | null; avatar_url: string | null; headline: string | null; role?: string | null } | null;
}

interface ConversationRow {
  id: string;
  type: string;
  name: string | null;
  last_message_at: string | null;
  participants: Participant[];
}

interface MessageRow {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string;
  created_at: string;
  sender?: { id: string; name: string | null; avatar_url: string | null } | null;
}

const MAX_MESSAGE_LENGTH = 4000;

function Avatar({ name, url, small = false }: { name?: string | null; url?: string | null; small?: boolean }) {
  const box = small ? "w-9 h-9" : "w-10 h-10";
  if (url) {
    return (
      <OptimizedImage
        src={url}
        alt={`${name || "Member"} avatar`}
        width={small ? 36 : 40}
        height={small ? 36 : 40}
        className={`${box} rounded-full object-cover border border-white/10 shrink-0`}
      />
    );
  }
  return (
    <div
      className={`${box} rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-sm font-bold text-white shrink-0`}
      aria-hidden="true"
    >
      {(name || "?").charAt(0).toUpperCase()}
    </div>
  );
}

function formatTime(iso: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) {
    return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  }
  return d.toLocaleDateString([], { month: "short", day: "numeric" });
}

/**
 * Inbox for 1:1 conversations between founders, investors and talent.
 * `activeId` selects a conversation; `startWith` (a profile id) opens or creates one.
 */
export function MessagesView({ activeId, startWith }: { activeId?: string; startWith?: string }) {
  const router = useRouter();
  const [me, setMe] = useState<{ id: string } | null>(null);
  const [conversations, setConversations] = useState<ConversationRow[]>([]);
  const [messages, setMessages] = useState<MessageRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingThread, setLoadingThread] = useState(false);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const loadConversations = useCallback(async (profileId: string) => {
    const { data } = await workflowService.listConversations(profileId);
    setConversations(((data as unknown) as ConversationRow[]) || []);
  }, []);

  // Initial load, plus "start a conversation with X" handling.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data: prof } = await profileService.getCurrentProfile();
      if (cancelled) return;
      if (!prof) {
        setLoading(false);
        return;
      }
      setMe({ id: prof.id });

      if (startWith && startWith !== prof.id) {
        const { conversationId, error } = await workflowService.openDirectMessage(prof.id, startWith);
        if (cancelled) return;
        if (conversationId) {
          router.replace(`/messages/${conversationId}`);
          return;
        }
        if (error) toast.error("Could not start that conversation. Please try again.");
      }

      await loadConversations(prof.id);
      if (!cancelled) setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [startWith, router, loadConversations]);

  // Load the open conversation.
  useEffect(() => {
    if (!activeId || !me) return;
    let cancelled = false;
    (async () => {
      setLoadingThread(true);
      const { data, error } = await workflowService.listMessages(activeId);
      if (cancelled) return;
      if (error) toast.error("Unable to load this conversation.");
      setMessages((data as MessageRow[]) || []);
      setLoadingThread(false);
      await workflowService.markConversationRead(activeId, me.id);
    })();
    return () => {
      cancelled = true;
    };
  }, [activeId, me]);

  useEffect(() => {
    // The messages are only on the page once loading ends, so wait for that too.
    if (!loading && !loadingThread) bottomRef.current?.scrollIntoView({ block: "nearest" });
  }, [messages.length, activeId, loading, loadingThread]);

  // Live updates for every conversation this person is in (the database sends
  // only those), so the list marks new messages while another one is open.
  useRealtimeSubscription({
    table: "messages",
    event: "INSERT",
    enabled: !!me,
    onData: async (payload) => {
      const incoming = payload.new as MessageRow;
      if (!incoming?.id || !me) return;
      if (incoming.conversation_id === activeId) {
        setMessages((prev) => (prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming]));
        await workflowService.markConversationRead(incoming.conversation_id, me.id);
      }
      loadConversations(me.id);
    },
  });

  // A deleted message leaves the other person's screen too. Only its id is sent.
  useRealtimeSubscription({
    table: "messages",
    event: "DELETE",
    enabled: !!me,
    onData: (payload) => {
      const id = (payload.old as { id?: string } | null)?.id;
      if (id) setMessages((prev) => (prev.some((m) => m.id === id) ? prev.filter((m) => m.id !== id) : prev));
    },
  });

  const handleDelete = async (messageId: string) => {
    if (!confirm("Delete this message for both of you? They may have read it already, or got it by email.")) return;
    const { deleted } = await workflowService.deleteMessage(messageId);
    if (!deleted) {
      toast.error("Could not delete the message. Please try again.");
      return;
    }
    setMessages((prev) => prev.filter((m) => m.id !== messageId));
    if (me) loadConversations(me.id);
  };

  // Catch up on anything missed while the connection was down.
  useLiveRefresh(async () => {
    if (!me) return;
    if (activeId) {
      const { data, error } = await workflowService.listMessages(activeId);
      if (!error && data.length) {
        const fresh = data as MessageRow[];
        setMessages((prev) => [...fresh, ...prev.filter((m) => m.conversation_id === activeId && m.created_at > fresh[fresh.length - 1].created_at)]);
      }
    }
    loadConversations(me.id);
  });

  const otherParticipant = useCallback(
    (conv: ConversationRow) => conv.participants?.find((p) => p.user_id !== me?.id)?.profile ?? null,
    [me]
  );

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeId) ?? null,
    [conversations, activeId]
  );
  const activeOther = activeConversation ? otherParticipant(activeConversation) : null;

  const isUnread = (conv: ConversationRow) => {
    const mine = conv.participants?.find((p) => p.user_id === me?.id);
    if (!mine?.last_read_at || !conv.last_message_at) return false;
    return new Date(conv.last_message_at) > new Date(mine.last_read_at) && conv.id !== activeId;
  };

  const handleSend = async () => {
    const content = draft.trim();
    if (!content || !activeId || !me || sending) return;
    setSending(true);
    // Clear the box first, so what they type while this one is sending is kept.
    setDraft("");
    try {
      const { data, error } = await workflowService.sendMessage(
        activeId,
        me.id,
        content.slice(0, MAX_MESSAGE_LENGTH)
      );
      if (error || !data) {
        toast.error("Message not sent. Please try again.");
        setDraft((typed) => (typed ? `${content}\n${typed}` : content));
        return;
      }
      setMessages((prev) => (prev.some((m) => m.id === (data as MessageRow).id) ? prev : [...prev, data as MessageRow]));
      loadConversations(me.id);
    } finally {
      setSending(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-8 h-8 border-2 border-white/20 border-t-white rounded-full animate-spin" />
      </div>
    );
  }

  const showListOnMobile = !activeId;

  return (
    <div className="w-full max-w-[1200px] mx-auto animate-in fade-in pb-6">
      {/* On a phone an open conversation gets the whole screen, so the message box stays in view. */}
      <div className={showListOnMobile ? "" : "hidden md:block"}>
        <AppHeader title="Messages" lead="Talk directly with the founders, investors and builders you are working with." art="messages" />
      </div>

      <div className="glass-panel stands rounded-2xl border border-white/10 overflow-hidden grid grid-cols-1 md:grid-cols-[320px_1fr] min-h-[60vh]">
        {/* Conversation list */}
        <aside
          aria-label="Conversations"
          className={`border-b md:border-b-0 md:border-r border-white/10 ${showListOnMobile ? "block" : "hidden md:block"}`}
        >
          {conversations.length === 0 ? (
            <div className="p-8 text-center">
              <Art name="messages" size={112} className="mx-auto mb-4" />
              <p className="text-sm text-white font-semibold mb-1">No conversations yet</p>
              <p className="text-xs text-on-surface-variant mb-4">
                Use the Message button on a founder, investor or talent profile to start one.
              </p>
              <Link href="/discover" className="text-xs text-primary hover:underline">
                Discover startups
              </Link>
            </div>
          ) : (
            <ul className="divide-y divide-white/5 max-h-[70vh] overflow-y-auto custom-scrollbar">
              {conversations.map((conv) => {
                const other = otherParticipant(conv);
                const active = conv.id === activeId;
                const unread = isUnread(conv);
                return (
                  <li key={conv.id}>
                    <Link
                      href={`/messages/${conv.id}`}
                      aria-current={active ? "page" : undefined}
                      className={`flex items-center gap-3 p-4 transition-colors ${
                        active ? "bg-white/10" : "hover:bg-white/5"
                      }`}
                    >
                      <Avatar name={other?.name} url={other?.avatar_url} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className={`text-sm truncate ${unread ? "font-bold text-white" : "font-medium text-on-surface"}`}>
                            {conv.name || other?.name || "Conversation"}
                          </span>
                          <span className="text-xs text-on-surface-variant shrink-0">
                            {formatTime(conv.last_message_at)}
                          </span>
                        </div>
                        <p className="text-xs text-on-surface-variant truncate">{other?.headline || ""}</p>
                      </div>
                      {unread && <span className="w-2 h-2 rounded-full bg-primary shrink-0" aria-label="Unread" />}
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </aside>

        {/* Thread */}
        <section className={`flex min-w-0 flex-col md:min-h-[60vh] ${showListOnMobile ? "hidden md:flex" : "flex h-[calc(100dvh-13rem)] min-h-64 md:h-auto"}`}>
          {!activeId ? (
            <div className="flex-1 flex items-center justify-center p-8 text-center text-sm text-on-surface-variant">
              Select a conversation to read and reply.
            </div>
          ) : (
            <>
              <div className="flex items-center gap-3 p-4 border-b border-white/10">
                <Link href="/messages" className="md:hidden p-1 -ml-1 text-on-surface-variant hover:text-white" aria-label="Back to conversations">
                  <Icon name="arrow_back" />
                </Link>
                <Avatar name={activeOther?.name} url={activeOther?.avatar_url} small />
                <div className="min-w-0">
                  {activeOther ? (
                    <ProfileLink profileId={activeOther.id} role={activeOther.role} className="text-sm font-bold text-white hover:underline">
                      {activeOther.name || "Member"}
                    </ProfileLink>
                  ) : (
                    <span className="text-sm font-bold text-white">Conversation</span>
                  )}
                  {activeOther?.headline && (
                    <p className="text-xs text-on-surface-variant truncate">{activeOther.headline}</p>
                  )}
                </div>
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto p-4 space-y-3 md:max-h-[55vh] custom-scrollbar" aria-live="polite">
                {loadingThread ? (
                  <div className="flex justify-center py-10">
                    <div className="w-6 h-6 border-2 border-white/20 border-t-white rounded-full animate-spin" />
                  </div>
                ) : messages.length === 0 ? (
                  <p className="text-center text-sm text-on-surface-variant py-10">
                    No messages yet. Say hello and share what you would like to discuss.
                  </p>
                ) : (
                  messages.map((m) => {
                    const mine = m.sender_id === me?.id;
                    return (
                      <div key={m.id} className={`flex flex-col ${mine ? "items-end" : "items-start"}`}>
                        <div
                          className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm whitespace-pre-wrap break-words ${
                            mine ? "bg-primary text-on-primary rounded-br-sm" : "bg-white/5 border border-white/10 text-white rounded-bl-sm"
                          }`}
                        >
                          {m.content}
                          <div className={`mt-1 text-xs ${mine ? "text-graphite/70" : "text-on-surface-variant"}`}>
                            {formatTime(m.created_at)}
                          </div>
                        </div>
                        {mine ? (
                          <button type="button" onClick={() => handleDelete(m.id)} className="px-2 py-1.5 text-xs text-on-surface-variant hover:text-white hover:underline">
                            Delete
                          </button>
                        ) : (
                          <ReportButton kind="message" id={m.id} what="this message" className="px-2 py-1.5 text-xs text-on-surface-variant hover:text-white hover:underline" />
                        )}
                      </div>
                    );
                  })
                )}
                <div ref={bottomRef} />
              </div>

              <form
                className="p-3 border-t border-white/10 flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSend();
                }}
              >
                <label htmlFor="message-input" className="sr-only">
                  Write a message
                </label>
                <textarea
                  id="message-input"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      handleSend();
                    }
                  }}
                  maxLength={MAX_MESSAGE_LENGTH}
                  rows={1}
                  placeholder="Write a message..."
                  className="min-w-0 flex-1 bg-surface-container-high border border-white/10 rounded-xl p-3 text-sm text-white focus:border-white/40 focus:outline-none resize-none"
                />
                <button
                  type="submit"
                  disabled={!draft.trim() || sending}
                  aria-label={sending ? "Sending" : "Send"}
                  className="px-4 py-2 bg-primary text-on-primary rounded-xl text-sm font-semibold hover:bg-primary/90 disabled:opacity-50 flex items-center gap-1"
                >
                  <Icon name="send" className="text-[18px]" />
                  <span className="hidden sm:inline">{sending ? "Sending..." : "Send"}</span>
                </button>
              </form>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
