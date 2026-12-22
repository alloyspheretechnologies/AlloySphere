"use client";

import { Icon } from "@/components/ui/icon";
import { useState } from "react";
import { shareTargets } from "@/lib/share";

/**
 * Share on LinkedIn, WhatsApp, X or email, or copy the link. Every button
 * opens the person's own app or composer: nothing is posted for them.
 */
export function ShareButtons({
  url,
  text,
  subject,
  label = "Share",
  className = "",
}: {
  url: string;
  text: string;
  subject?: string;
  label?: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  const t = shareTargets(url, text, subject);
  const link =
    "inline-flex items-center gap-1 rounded-lg border border-white/15 px-2.5 py-1.5 text-xs font-medium text-white/85 hover:border-white/40 hover:text-white transition-colors";

  const copy = async () => {
    try {
      if (typeof navigator !== "undefined" && navigator.share && /Mobi|Android/i.test(navigator.userAgent)) {
        await navigator.share({ url, text });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* person cancelled the share sheet */
    }
  };

  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`}>
      <span className="text-xs text-on-surface-variant">{label}:</span>
      <a className={link} href={t.linkedin} target="_blank" rel="noopener noreferrer">LinkedIn</a>
      <a className={link} href={t.whatsapp} target="_blank" rel="noopener noreferrer">WhatsApp</a>
      <a className={link} href={t.x} target="_blank" rel="noopener noreferrer">X</a>
      <a className={link} href={t.email}>Email</a>
      <button type="button" onClick={copy} className={link}>
        <Icon name={copied ? "check" : "link"} className="text-[14px] leading-none" />
        {copied ? "Copied" : "Copy link"}
      </button>
    </div>
  );
}
