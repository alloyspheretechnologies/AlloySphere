import { Fragment, type ReactNode } from "react";

/** Renders **bold** spans inside a line. */
function inline(line: string): ReactNode {
  const parts = line.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) =>
    part.startsWith("**") && part.endsWith("**") ? (
      <strong key={i} className="font-semibold text-white">
        {part.slice(2, -2)}
      </strong>
    ) : (
      <Fragment key={i}>{part}</Fragment>
    )
  );
}

/**
 * Minimal, safe renderer for assistant output: "## " headings, "- " bullets,
 * and paragraphs. Text is rendered as React text, never as HTML.
 */
export function AiText({ text }: { text: string }) {
  const blocks: ReactNode[] = [];
  let bullets: string[] = [];

  const flush = () => {
    if (!bullets.length) return;
    blocks.push(
      <ul key={`ul-${blocks.length}`} className="list-disc pl-5 space-y-1">
        {bullets.map((b, i) => (
          <li key={i}>{inline(b)}</li>
        ))}
      </ul>
    );
    bullets = [];
  };

  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line) {
      flush();
      continue;
    }
    const heading = line.match(/^#{1,4}\s+(.*)$/);
    const bullet = line.match(/^(?:[-*•]|\d+\.)\s+(.*)$/);
    if (heading) {
      flush();
      blocks.push(
        <h4 key={`h-${blocks.length}`} className="text-xs font-bold uppercase tracking-wider text-white/80 pt-2">
          {heading[1].replace(/\*\*/g, "")}
        </h4>
      );
    } else if (bullet) {
      bullets.push(bullet[1]);
    } else {
      flush();
      blocks.push(<p key={`p-${blocks.length}`}>{inline(line)}</p>);
    }
  }
  flush();

  return <div className="space-y-2 text-sm leading-relaxed text-on-surface">{blocks}</div>;
}

/** Plain-text version for copying or pasting into a form field. */
export function aiTextToPlain(text: string): string {
  return text
    .split("\n")
    .map((l) => l.replace(/^#{1,4}\s+/, "").replace(/\*\*/g, ""))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
