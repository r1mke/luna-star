"use client";

import { useEffect } from "react";

// Replaces the root layout when it fails, so it cannot rely on globals.css or
// next/font. Inline styles keep it on-brand without dependencies.
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    // TODO(F7): report to Sentry once monitoring is set up.
    console.error(error);
  }, [error]);

  return (
    <html lang="bs">
      <body
        style={{
          margin: 0,
          minHeight: "100dvh",
          display: "grid",
          placeItems: "center",
          fontFamily: "system-ui, sans-serif",
          color: "#16213a",
          background: "#f6f1e9",
          textAlign: "center",
          padding: "1rem",
        }}
      >
        <title>Greška | Mavi Star Kakanj</title>
        <main>
          <h1 style={{ fontFamily: "Georgia, serif", fontSize: "2.25rem", margin: 0 }}>
            Nešto nije u redu
          </h1>
          <p style={{ color: "#5d6475", marginTop: "1rem" }}>
            Došlo je do greške. Pokušajte ponovo za nekoliko trenutaka.
          </p>
          <button
            type="button"
            onClick={() => retry()}
            style={{
              marginTop: "2rem",
              minHeight: 44,
              padding: "0 1.5rem",
              border: 0,
              borderRadius: 2,
              background: "#16213a",
              color: "#fff",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Pokušaj ponovo
          </button>
        </main>
      </body>
    </html>
  );
}
