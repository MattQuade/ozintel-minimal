import type { Metadata } from "next";
import { LegalAcceptList } from "@/components/LegalAccept";

export const metadata: Metadata = {
  title: "Terms, Agreement, and Privacy · OzIntel",
  robots: { index: false, follow: false },
};

const button = {
  display: "block",
  width: "90%",
  maxWidth: 400,
  padding: 20,
  fontSize: "1.2rem",
  borderRadius: 12,
  color: "white",
  textDecoration: "none",
  fontWeight: "bold",
  boxSizing: "border-box" as const,
  textAlign: "center" as const,
};

export default function LegalIndexPage() {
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
      <h1 style={{ color: "#5eead4" }}>Terms/Agreement/Privacy</h1>
      <p style={{ color: "#94a3b8" }}>Not published on the public site.</p>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 12,
          alignItems: "center",
          marginTop: 24,
        }}
      >
        <a href="/operations/legal/terms" style={{ ...button, background: "#334155" }}>
          Terms of Service
        </a>
        <a href="/operations/legal/user-agreement" style={{ ...button, background: "#1e3a5f" }}>
          User Agreement
        </a>
        <a href="/operations/legal/privacy" style={{ ...button, background: "#134e4a" }}>
          Privacy Policy
        </a>
      </div>
      <LegalAcceptList />
    </main>
  );
}
