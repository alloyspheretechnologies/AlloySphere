"use client";

import { useEffect } from "react";
import * as Sentry from "@sentry/nextjs";

/**
 * Last-resort error page, shown when the root layout itself fails to render.
 * It replaces the root layout, so it brings its own <html> and <body> and uses
 * inline styles rather than relying on the app's global CSS.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: "16px",
          padding: "24px",
          textAlign: "center",
          background: "#000",
          color: "#fff",
          fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, sans-serif",
        }}
      >
        <title>Something went wrong | AlloySphere</title>
        <h1 style={{ fontSize: "28px", margin: 0 }}>Something went wrong</h1>
        <p style={{ maxWidth: "420px", margin: 0, color: "#a1a1aa" }}>
          AlloySphere hit an unexpected error. Our team has been notified. Please try again.
        </p>
        <div style={{ display: "flex", gap: "12px" }}>
          <button
            onClick={() => reset()}
            style={{
              padding: "12px 20px",
              borderRadius: "12px",
              border: "none",
              background: "#fff",
              color: "#000",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Try again
          </button>
          {/* A plain link: the router may be what failed. */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a
            href="/"
            style={{
              padding: "12px 20px",
              borderRadius: "12px",
              border: "1px solid rgba(255,255,255,0.2)",
              color: "#fff",
              textDecoration: "none",
              fontWeight: 600,
            }}
          >
            Go home
          </a>
        </div>
      </body>
    </html>
  );
}
