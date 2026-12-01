"use client";

import { useEffect, useState } from "react";

type SpendLine = {
  name: string;
  expenses: number;
  capital: number | null;
};

type Cluster = {
  id: string;
  name: string;
  note: string;
  expenses: number;
  capital: number | null;
  lines: SpendLine[];
  linesSumToHeadline: boolean;
};

type Payload = {
  source: {
    title: string;
    url: string;
    handedDown: string;
    generalGovernmentExpensesBillion: number;
    generalGovernmentSource: string;
  };
  totalExpenses: number;
  clusters: Cluster[];
};

function money(millions: number | null): string {
  if (millions == null) return "—";
  if (Math.abs(millions) >= 1000) {
    return `$${(millions / 1000).toFixed(1)}b`;
  }
  return `$${millions.toFixed(1)}m`;
}

export default function NswSpendPage() {
  const [data, setData] = useState<Payload | null>(null);
  const [error, setError] = useState("");
  const [openId, setOpenId] = useState("");

  useEffect(() => {
    let cancelled = false;
    fetch("/api/nswspend", { credentials: "same-origin" })
      .then(async (res) => {
        const body = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(body.error || "Could not open this page.");
        return body as Payload;
      })
      .then((body) => {
        if (!cancelled) setData(body);
      })
      .catch((err: Error) => {
        if (!cancelled) setError(err.message || "Could not open this page.");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <main
      style={{
        maxWidth: 720,
        margin: "0 auto",
        padding: "28px 16px 64px",
        fontFamily: "system-ui, sans-serif",
        color: "#1c1917",
      }}
    >
      <p style={{ margin: "0 0 8px", fontSize: 13, letterSpacing: "0.04em", color: "#78716c" }}>
        OzIntel
      </p>
      <h1 style={{ margin: "0 0 8px", fontSize: 28, fontWeight: 650 }}>NSW spend</h1>
      {error && <p style={{ marginTop: 24 }}>{error}</p>}
      {!error && !data && <p style={{ marginTop: 24 }}>Loading…</p>}
      {data && (
        <>
          <p style={{ margin: "0 0 18px", lineHeight: 1.45, color: "#44403c" }}>
            {data.source.generalGovernmentSource}:{" "}
            <strong>${data.source.generalGovernmentExpensesBillion.toFixed(1)} billion</strong>.
            The departments below are the 2026–27 budget, handed down {data.source.handedDown}.
            Money a department passes to its own agencies is counted once.
          </p>
          <p style={{ margin: "0 0 22px", fontSize: 14, color: "#57534e" }}>
            Adding the departments gives {money(data.totalExpenses)}. That is larger than the
            general government total because Transport includes the rail corporations and Treasury
            includes administered items. It is not a second official budget result.{" "}
            <a href={data.source.url}>{data.source.title}</a>.
          </p>
          <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
            {data.clusters.map((cluster) => {
              const open = openId === cluster.id;
              return (
                <li
                  key={cluster.id}
                  style={{ borderTop: "1px solid #e7e5e4" }}
                >
                  <button
                    type="button"
                    onClick={() => setOpenId(open ? "" : cluster.id)}
                    style={{
                      width: "100%",
                      textAlign: "left",
                      background: "transparent",
                      border: 0,
                      padding: "14px 0",
                      cursor: "pointer",
                      color: "inherit",
                    }}
                  >
                    <span style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
                      <span style={{ fontSize: 17 }}>{cluster.name}</span>
                      <span style={{ fontVariantNumeric: "tabular-nums", fontWeight: 650 }}>
                        {money(cluster.expenses)}
                      </span>
                    </span>
                    <span style={{ display: "block", marginTop: 4, fontSize: 13, color: "#78716c" }}>
                      Capital {money(cluster.capital)} · {open ? "Hide agencies" : "Show agencies"}
                    </span>
                  </button>
                  {open && (
                    <div style={{ padding: "0 0 16px" }}>
                      {cluster.note && (
                        <p style={{ margin: "0 0 10px", fontSize: 14, color: "#44403c" }}>{cluster.note}</p>
                      )}
                      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
                        <thead>
                          <tr style={{ color: "#78716c", textAlign: "right" }}>
                            <th style={{ textAlign: "left", fontWeight: 500, paddingBottom: 6 }}>Agency</th>
                            <th style={{ fontWeight: 500, paddingBottom: 6 }}>Expenses</th>
                            <th style={{ fontWeight: 500, paddingBottom: 6 }}>Capital</th>
                          </tr>
                        </thead>
                        <tbody>
                          {cluster.lines.map((line) => (
                            <tr key={line.name} style={{ borderTop: "1px solid #f5f5f4" }}>
                              <td style={{ padding: "7px 8px 7px 0" }}>{line.name}</td>
                              <td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>
                                {money(line.expenses)}
                              </td>
                              <td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>
                                {money(line.capital)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      {!cluster.linesSumToHeadline && (
                        <p style={{ margin: "10px 0 0", fontSize: 13, color: "#78716c" }}>
                          These agency rows are not added into the headline.
                        </p>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </main>
  );
}
