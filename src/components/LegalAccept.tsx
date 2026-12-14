"use client";

import { useEffect, useState } from "react";

export type LegalAcceptKind = "terms" | "agreement" | "privacy";

const boxes: { kind: LegalAcceptKind; label: string }[] = [
  { kind: "terms", label: "Accept Terms of Service" },
  { kind: "agreement", label: "Accept User Agreement" },
  { kind: "privacy", label: "Accept Privacy Policy" },
];

function storageKey(kind: LegalAcceptKind) {
  return `ozintel_accept_${kind}`;
}

function readLocal(kind: LegalAcceptKind) {
  try {
    return localStorage.getItem(storageKey(kind)) === "1";
  } catch {
    return false;
  }
}

function writeLocal(kind: LegalAcceptKind, accepted: boolean) {
  try {
    localStorage.setItem(storageKey(kind), accepted ? "1" : "0");
  } catch {
    /* private mode */
  }
}

export function LegalAcceptList() {
  return (
    <div style={{ margin: "28px auto 0", maxWidth: 400, textAlign: "left" }}>
      {boxes.map((box) => (
        <LegalAccept key={box.kind} kind={box.kind} label={box.label} />
      ))}
    </div>
  );
}

export default function LegalAccept({
  kind,
  label,
}: {
  kind: LegalAcceptKind;
  label: string;
}) {
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setChecked(readLocal(kind));
    void fetch("/api/legal-accept", { credentials: "include", cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) return null;
        return res.json();
      })
      .then((data) => {
        if (cancelled || !data?.success || !data.accepted) return;
        const on = Boolean(data.accepted[kind]);
        writeLocal(kind, on);
        setChecked(on);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [kind]);

  const onChange = (next: boolean) => {
    setChecked(next);
    writeLocal(kind, next);
    void fetch("/api/legal-accept", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind, accepted: next }),
    }).catch(() => {});
  };

  return (
    <label
      style={{
        display: "flex",
        alignItems: "center",
        gap: 10,
        marginTop: 16,
        fontSize: "1rem",
        color: "#e2e8f0",
        cursor: "pointer",
      }}
    >
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        style={{ width: 18, height: 18, margin: 0 }}
      />
      {label}
    </label>
  );
}
