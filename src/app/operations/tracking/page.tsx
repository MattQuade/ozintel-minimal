import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Tracking",
};

export default function TrackingInstallPage() {
  return (
    <main
      style={{
        fontFamily: "system-ui",
        background: "#0f172a",
        color: "white",
        minHeight: "100vh",
        padding: 24,
        textAlign: "center",
      }}
    >
      <p style={{ margin: "0 0 16px" }}>
        <a href="/operations" style={{ color: "#38bdf8" }}>
          ← Operations
        </a>
      </p>
      <h1 style={{ color: "#22d3ee" }}>Tracking</h1>
      <p style={{ color: "#94a3b8", lineHeight: 1.45, maxWidth: 420, margin: "0 auto 16px" }}>
        Install OzIntel Alerts on the Android truck phone. That app opens this same
        OzIntel site and keeps sharing location if the screen locks.
      </p>
      <p style={{ color: "#cbd5e1", lineHeight: 1.45, maxWidth: 420, margin: "0 auto" }}>
        Viewers stay on OzIntel and watch at{" "}
        <a href="/location" style={{ color: "#7dd3fc" }}>
          /location
        </a>
        . They do not need this app.
      </p>
      <a
        href="https://ozintel.com.au/OzIntel-Alerts-1.0.4.apk"
        download="OzIntel-Alerts-1.0.4.apk"
        style={{
          display: "block",
          width: "90%",
          maxWidth: 400,
          margin: "24px auto 0",
          padding: 20,
          fontSize: "1.3rem",
          borderRadius: 12,
          background: "#0ea5e9",
          color: "white",
          textDecoration: "none",
          fontWeight: "bold",
          boxSizing: "border-box",
          textAlign: "center",
        }}
      >
        Download OzIntel Alerts 1.0.4
      </a>
      <p style={{ color: "#94a3b8", fontSize: "0.9rem", marginTop: 16 }}>
        After download, open the file and install. Then restore your OzIntel account
        in the app and tap Start sharing.
      </p>
    </main>
  );
}
