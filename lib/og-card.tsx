import { ImageResponse } from "next/og";

export const OG_SIZE = { width: 1200, height: 630 };

/** Branded 1200x630 share card (Deep Graphite, Soft Cloud White, Sunshine Yellow). */
export function renderShareCard({
  kicker,
  title,
  subtitle,
  chips = [],
}: {
  kicker: string;
  title: string;
  subtitle?: string | null;
  chips?: string[];
}) {
  const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          background: "radial-gradient(circle at 85% 15%, #3a3d44 0%, #2B2D31 50%, #1c1e22 100%)",
          color: "#F5F6F8",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 28, fontWeight: 700 }}>
            <div
              style={{
                width: 42,
                height: 42,
                borderRadius: 12,
                border: "2px solid #FFC83D",
                color: "#FFC83D",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 22,
              }}
            >
              &Delta;
            </div>
            AlloySphere
          </div>
          <div style={{ display: "flex", fontSize: 22, color: "#FFC83D", textTransform: "uppercase", letterSpacing: "0.12em" }}>
            {clip(kicker, 40)}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ display: "flex", fontSize: 72, fontWeight: 800, lineHeight: 1.05, letterSpacing: "-0.03em" }}>
            {clip(title, 48)}
          </div>
          {subtitle ? (
            <div style={{ display: "flex", fontSize: 30, color: "#B9BCC4", lineHeight: 1.35, maxWidth: 1000 }}>
              {clip(subtitle, 150)}
            </div>
          ) : null}
        </div>

        <div style={{ display: "flex", gap: 12 }}>
          {chips.filter(Boolean).slice(0, 4).map((c) => (
            <div
              key={c}
              style={{
                display: "flex",
                padding: "8px 18px",
                borderRadius: 999,
                border: "1px solid rgba(245,246,248,0.25)",
                fontSize: 22,
                color: "#F5F6F8",
              }}
            >
              {clip(c, 36)}
            </div>
          ))}
        </div>
      </div>
    ),
    OG_SIZE
  );
}
