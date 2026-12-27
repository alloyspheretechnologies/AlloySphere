"use client";

import { useState } from "react";
import Link from "next/link";
import { Modal } from "@/components/shared/modal";
import { toast } from "@/components/shared/toast";
import { profileService } from "@/lib/services/profile.service";
import { workflowService } from "@/lib/services/workflow.service";
import {
  pitchRequestService,
  MAX_INTRO_REQUESTS_PER_30_DAYS,
  MAX_PENDING_INTRO_REQUESTS,
} from "@/lib/services/pitch-request.service";
import { friendlyDbError, fundraisingService } from "@/lib/services/fundraising.service";

interface IntroRequestButtonProps {
  investorProfileId: string;
  investorName: string;
  className?: string;
}

/**
 * "Request intro" for founders: opens a short note to an investor on behalf
 * of the founder's startup. Loads the founder's context only when clicked.
 */
export function IntroRequestButton({ investorProfileId, investorName, className }: IntroRequestButtonProps) {
  const [open, setOpen] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState("");
  const [context, setContext] = useState<{ profileId: string; startup: any } | null>(null);
  const [shareDataRoom, setShareDataRoom] = useState(false);
  const [existing, setExisting] = useState<{ status: string; initiated_by: string } | null>(null);

  const start = async () => {
    if (preparing) return;
    setPreparing(true);
    try {
      const { data: profile } = await profileService.getCurrentProfile();
      if (!profile) {
        window.location.assign("/login");
        return;
      }
      const { startup, memberRole } = await workflowService.getWorkspaceContext(profile.id);
      if (!startup || memberRole !== "owner") {
        toast.info("Create your startup profile first. Only the startup owner can request intros.");
        return;
      }
      const { data: found } = await pitchRequestService.findBetween(startup.id, investorProfileId);
      setExisting(found ? { status: found.status, initiated_by: found.initiated_by } : null);
      setContext({ profileId: profile.id, startup });
      setOpen(true);
    } catch (e) {
      console.error(e);
      toast.error("Couldn't start the intro request. Please try again.");
    } finally {
      setPreparing(false);
    }
  };

  const send = async () => {
    if (!context || sending) return;
    setSending(true);
    try {
      const { error } = await pitchRequestService.createIntroRequest({
        founder_id: context.profileId,
        startup_id: context.startup.id,
        investor_id: investorProfileId,
        message: message.trim() || null,
      });
      if (error) {
        toast.error(
          error.code === "LIMIT_EXCEEDED"
            ? error.message
            : friendlyDbError(error, "Couldn't send the intro request. Please try again.")
        );
        return;
      }
      if (shareDataRoom) {
        const { error: grantError } = await fundraisingService.grantAccess(context.startup.id, investorProfileId, 30);
        if (grantError) toast.error("Your note was sent, but the data room could not be shared. Try again from Data Room.");
      }
      toast.success(`Intro request sent to ${investorName}.`);
      setExisting({ status: "pending", initiated_by: "founder" });
      setMessage("");
      setOpen(false);
    } catch (e) {
      console.error(e);
      toast.error("Couldn't send the intro request. Please try again.");
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={start}
        disabled={preparing}
        className={
          className ??
          "px-4 py-1.5 text-xs font-semibold text-on-primary bg-primary rounded-lg hover:bg-primary/90 transition-all disabled:opacity-50"
        }
      >
        {preparing ? "Loading..." : "Request intro"}
      </button>

      <Modal open={open} onClose={() => setOpen(false)} title={`Request an intro to ${investorName}`} size="lg">
        {existing ? (
          <div className="space-y-4">
            <p className="text-sm text-on-surface-variant">
              {existing.initiated_by === "investor"
                ? `${investorName} already asked for your pitch. Answer it in Investor Requests.`
                : existing.status === "pending"
                ? `Your intro request to ${investorName} is waiting for a reply.`
                : existing.status === "accepted"
                ? `${investorName} accepted your intro. Continue in Messages.`
                : `${investorName} declined this request. You can withdraw it and try again later with an update.`}
            </p>
            <div className="flex justify-end gap-3">
              <Link
                href={existing.status === "accepted" ? `/messages?to=${investorProfileId}` : "/pitch-requests"}
                className="px-5 py-2 bg-primary text-on-primary rounded-xl text-sm font-semibold hover:bg-primary/90"
              >
                {existing.status === "accepted" ? "Open messages" : "View requests"}
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="glass-panel p-4 rounded-xl border border-white/5 text-sm">
              <div className="text-white font-medium">From {context?.startup?.name}</div>
              <div className="text-xs text-on-surface-variant mt-1">
                The investor sees your note, your startup profile and anything you shared with signed-in members.
                Up to {MAX_PENDING_INTRO_REQUESTS} unanswered requests at a time and {MAX_INTRO_REQUESTS_PER_30_DAYS} every 30 days, so make each one count.
              </div>
            </div>
            <div className="space-y-2">
              <label htmlFor="intro-message" className="text-sm text-on-surface-variant font-medium">
                Your note
              </label>
              <textarea
                id="intro-message"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                maxLength={1000}
                className="w-full bg-surface-container-high border border-white/10 rounded-xl p-3 text-sm text-white focus:border-white/40 focus:outline-none min-h-[140px] resize-none"
                placeholder="What you build, the traction so far, what you're raising, and why this investor is a fit..."
              />
              <div className="text-xs text-on-surface-variant text-right">{message.length}/1000</div>
            </div>
            <label className="flex items-start gap-3 text-sm text-on-surface-variant cursor-pointer">
              <input
                type="checkbox"
                checked={shareDataRoom}
                onChange={(e) => setShareDataRoom(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-white"
              />
              <span>
                Share my round amount and terms, pitch deck and investor documents with {investorName} for 30 days, so they can read them now.
              </span>
            </label>
            <div className="flex items-center justify-between gap-3 pt-4 border-t border-white/5">
              <Link href="/workspace/fundraising" className="text-xs text-on-surface-variant hover:text-white underline">
                Check your investor profile first
              </Link>
              <div className="flex gap-3">
                <button onClick={() => setOpen(false)} className="px-4 py-2 text-sm text-on-surface-variant hover:text-white">
                  Cancel
                </button>
                <button
                  onClick={send}
                  disabled={sending || message.trim().length < 20}
                  className="px-6 py-2 bg-primary text-on-primary rounded-xl text-sm font-semibold hover:bg-primary/90 disabled:opacity-50"
                >
                  {sending ? "Sending..." : "Send request"}
                </button>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
