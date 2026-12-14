import type { ReactNode } from "react";
import LegalAccept, { type LegalAcceptKind } from "@/components/LegalAccept";
import LegalLinks from "@/components/LegalLinks";

export function LegalSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section style={{ marginTop: 28 }}>
      <h2
        style={{
          fontSize: "1.25rem",
          color: "#5eead4",
          margin: "0 0 8px",
        }}
      >
        {title}
      </h2>
      {children}
    </section>
  );
}

export default function LegalPage({
  title,
  accept,
  children,
}: {
  title: string;
  accept: { kind: LegalAcceptKind; label: string };
  children: ReactNode;
}) {
  return (
    <main
      style={{
        fontFamily: "system-ui",
        background: "#0f172a",
        color: "#e2e8f0",
        minHeight: "100vh",
        padding: "28px 16px 64px",
      }}
    >
      <style>{`
        .oz-legal p { margin: 0 0 12px; line-height: 1.55; }
        .oz-legal ul { margin: 0 0 12px; padding-left: 1.2rem; line-height: 1.55; }
        .oz-legal li { margin: 0 0 6px; }
        .oz-legal a { color: #5eead4; }
      `}</style>
      <div className="oz-legal" style={{ maxWidth: 680, margin: "0 auto" }}>
        <p style={{ margin: "0 0 8px" }}>
          <a href="/operations" style={{ color: "#94a3b8", textDecoration: "none" }}>
            ← Operations
          </a>
        </p>
        <h1 style={{ color: "#5eead4", margin: "10px 0 8px", fontSize: "2.1rem" }}>
          {title}
        </h1>
        <p style={{ color: "#94a3b8", marginTop: 0 }}>
          L.A.S. Pty Ltd (ABN 79 095 176 373)
          <br />
          10 Lockhart Road, Collingullie NSW 2650
          <br />
          Last updated 14 December 2026
        </p>
        {children}
        <LegalAccept kind={accept.kind} label={accept.label} />
        <LegalLinks />
      </div>
    </main>
  );
}
