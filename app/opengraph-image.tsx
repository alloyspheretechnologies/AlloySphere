import { ImageResponse } from "next/og";

export const alt =
  "AlloySphere – Discover Startups, Find Talent & Connect with Investors";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px",
          background:
            "radial-gradient(circle at 80% 20%, #34383f 0%, #1c1e22 55%, #141619 100%)",
          color: "#f4f4f1",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "16px",
            fontSize: 28,
            fontWeight: 700,
            letterSpacing: "-0.02em",
          }}
        >
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: 12,
              border: "2px solid #ffd23f",
              color: "#ffd23f",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 24,
            }}
          >
            &Delta;
          </div>
          <span>AlloySphere</span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <div
            style={{
              fontSize: 60,
              fontWeight: 800,
              lineHeight: 1.1,
              letterSpacing: "-0.03em",
              maxWidth: "960px",
            }}
          >
            Discover Startups, Find Talent &amp; Connect with Investors
          </div>
          <div
            style={{
              fontSize: 26,
              color: "#a9adb5",
              maxWidth: "860px",
              lineHeight: 1.4,
            }}
          >
            One collaborative startup operating system for founders, builders,
            and investors.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderTop: "1px solid rgba(244,244,241,0.12)",
            paddingTop: "24px",
            fontSize: 20,
            color: "#d3d5d9",
          }}
        >
          <span>alloysphere.online</span>
          <span>Startups &bull; Opportunities &bull; Execution</span>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
