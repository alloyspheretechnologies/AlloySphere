"use client";

import { useRef, useState } from "react";
import { Icon } from "@/components/ui/icon";
import { OptimizedImage } from "@/components/shared/optimized-image";
import { toast } from "@/components/shared/toast";
import { checkUpload, UPLOAD_RULES } from "@/lib/uploads";
import { fitImage, type StartupImageKind } from "@/lib/startup/images";

const COPY: Record<StartupImageKind, { title: string; help: string }> = {
  logo: { title: "Logo", help: "Shown next to your startup's name everywhere. A square picture works best." },
  cover: { title: "Cover", help: "The wide picture at the top of your startup page. 1600 by 400 pixels or larger works best." },
};

/** Makes the picture smaller and drops hidden data, such as where a photo was taken. */
async function prepare(kind: StartupImageKind, file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    const { canvas: size, draw } = fitImage(kind, bitmap.width, bitmap.height);
    const canvas = document.createElement("canvas");
    canvas.width = size.width;
    canvas.height = size.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("no canvas");
    // JPEG has no transparency: without this, see-through logos turn black.
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, size.width, size.height);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bitmap, draw.x, draw.y, draw.width, draw.height);
    return await new Promise((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("no picture"))), "image/jpeg", 0.88)
    );
  } finally {
    bitmap.close();
  }
}

function ImageField({ slug, name, kind, url, onChange }: { slug: string; name: string; kind: StartupImageKind; url: string | null; onChange: (url: string | null) => void }) {
  const [busy, setBusy] = useState<"upload" | "remove" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const { title, help } = COPY[kind];
  const endpoint = `/api/startups/${encodeURIComponent(slug)}/images`;

  const send = async (action: "upload" | "remove", run: () => Promise<Response>) => {
    setBusy(action);
    setError(null);
    try {
      const res = await run();
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error);
      onChange(body.url);
      toast.success(action === "upload" ? `${title} saved.` : `${title} removed.`);
    } catch (e) {
      setError((e instanceof Error && e.message !== "Failed to fetch" && e.message) || "That didn't work. Check your connection and try again.");
    } finally {
      setBusy(null);
    }
  };

  const pick = async (file: File | undefined) => {
    if (input.current) input.current.value = "";
    if (!file || busy) return;
    const problem = checkUpload(file, UPLOAD_RULES.startupImage);
    if (problem) return setError(problem);
    await send("upload", async () => {
      const blob = await prepare(kind, file).catch(() => {
        throw new Error("This picture can't be opened. Try another JPG, PNG or WebP file.");
      });
      const form = new FormData();
      form.set("kind", kind);
      form.set("file", blob, `${kind}.jpg`);
      return fetch(endpoint, { method: "POST", body: form });
    });
  };

  const button = "min-h-10 px-4 rounded-lg border border-white/25 text-sm font-semibold text-white hover:border-white disabled:opacity-50";
  return (
    <div role="group" aria-label={title} className="min-w-0 space-y-3">
      <div className="text-sm text-on-surface-variant font-medium">{title}</div>
      <div className={`overflow-hidden rounded-2xl border border-white/15 bg-surface-container-high ${kind === "logo" ? "h-28 w-28" : "h-28 w-full"}`}>
        {url ? (
          <OptimizedImage
            src={url}
            alt={`${name} ${kind}`}
            width={kind === "logo" ? 112 : 800}
            height={kind === "logo" ? 112 : 200}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-on-surface-variant">
            <Icon name="photo_camera" className="text-2xl" />
          </div>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={!!busy} onClick={() => input.current?.click()} className={button}>
          {busy === "upload" ? "Uploading..." : url ? `Replace ${kind}` : `Add ${kind}`}
        </button>
        {url && (
          <button
            type="button"
            disabled={!!busy}
            onClick={() => send("remove", () => fetch(`${endpoint}?kind=${kind}`, { method: "DELETE" }))}
            className="min-h-10 px-2 text-sm font-semibold text-red-400 hover:underline disabled:opacity-50"
          >
            {busy === "remove" ? "Removing..." : `Remove ${kind}`}
          </button>
        )}
      </div>
      <p className="text-xs text-on-surface-variant">{help} JPG, PNG or WebP, up to 20 MB.</p>
      {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
      <input
        ref={input}
        type="file"
        aria-label={`Choose a ${kind} picture`}
        accept="image/jpeg,image/png,image/webp"
        onChange={(e) => pick(e.target.files?.[0])}
        className="hidden"
      />
    </div>
  );
}

/** Logo and cover of a startup. Each picture is saved as soon as it is chosen. */
export function StartupImages({ startup, onChange }: {
  startup: { slug: string; name: string; logo_url: string | null; cover_image: string | null };
  onChange: (change: { logo_url?: string | null; cover_image?: string | null }) => void;
}) {
  return (
    <div id="pictures" className="scroll-mt-24">
      <h2 className="text-lg font-bold text-white mb-1">Logo and cover</h2>
      <p className="mb-6 text-sm text-on-surface-variant">Pictures are saved as soon as you choose them. Anyone who can open your startup page sees them.</p>
      <div className="grid grid-cols-1 gap-8 sm:grid-cols-[auto_1fr]">
        <div className="sm:w-48">
          <ImageField slug={startup.slug} name={startup.name} kind="logo" url={startup.logo_url} onChange={(logo_url) => onChange({ logo_url })} />
        </div>
        <ImageField slug={startup.slug} name={startup.name} kind="cover" url={startup.cover_image} onChange={(cover_image) => onChange({ cover_image })} />
      </div>
    </div>
  );
}
