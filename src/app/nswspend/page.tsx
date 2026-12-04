"use client";

import { useEffect, useState } from "react";

type SpendNode = {
  name: string;
  expenses: number;
  capital?: number | null;
  hint?: string;
  note?: string;
  children?: SpendNode[];
};

type Cluster = SpendNode & {
  id: string;
  note: string;
  capital: number | null;
  lines: SpendNode[];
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
  assets: {
    consolidated: number;
    rows: SpendNode[];
  };
  grants: {
    total: number;
    passedOn: number;
    rows: SpendNode[];
  };
};

function money(millions: number | null | undefined): string {
  if (millions == null) return "";
  const [whole, frac] = millions.toFixed(1).split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `$${grouped}.${frac}m`;
}

function Row({
  node,
  path,
  depth,
  open,
  onToggle,
  note,
}: {
  node: SpendNode;
  path: string;
  depth: number;
  open: Record<string, boolean>;
  onToggle: (path: string) => void;
  note?: string;
}) {
  const children = node.children || [];
  const expandable = children.length > 0;
  const isOpen = Boolean(open[path]);
  const capital = node.capital;

  const body = (
    <>
      <span style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "baseline" }}>
        <span>
          {expandable ? (isOpen ? "▾ " : "▸ ") : ""}
          {node.name}
        </span>
        <span style={{ fontVariantNumeric: "tabular-nums", fontWeight: depth === 0 ? 650 : 500 }}>
          {money(node.expenses)}
        </span>
      </span>
      {capital != null && (
        <span style={{ display: "block", marginTop: 2, fontSize: 13, color: "#78716c" }}>
          Capital {money(capital)}
        </span>
      )}
      {node.hint && (
        <span style={{ display: "block", marginTop: 2, fontSize: 13, color: "#78716c" }}>
          {node.hint}
        </span>
      )}
    </>
  );

  return (
    <li style={{ borderTop: depth === 0 ? "1px solid #e7e5e4" : "none" }}>
      {expandable ? (
        <button
          type="button"
          onClick={() => onToggle(path)}
          style={{
            width: "100%",
            textAlign: "left",
            background: "transparent",
            border: 0,
            padding: depth === 0 ? "14px 0" : "8px 0",
            paddingLeft: depth * 16,
            cursor: "pointer",
            color: "inherit",
            fontSize: depth === 0 ? 17 : 15,
          }}
        >
          {body}
        </button>
      ) : (
        <div
          style={{
            padding: depth === 0 ? "14px 0" : "8px 0",
            paddingLeft: depth * 16,
            fontSize: depth === 0 ? 17 : 15,
          }}
        >
          {body}
        </div>
      )}
      {isOpen && (note || node.note) && (
        <p style={{ margin: "0 0 8px", paddingLeft: depth * 16, fontSize: 14, color: "#44403c" }}>
          {note || node.note}
        </p>
      )}
      {isOpen && (
        <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
          {children.map((child) => (
            <Row
              key={child.name}
              node={child}
              path={`${path}/${child.name}`}
              depth={depth + 1}
              open={open}
              onToggle={onToggle}
            />
          ))}
        </ul>
      )}
    </li>
  );
}

export default function NswSpendPage() {
  const [data, setData] = useState<Payload | null>(null);
  const [error, setError] = useState("");
  const [open, setOpen] = useState<Record<string, boolean>>({});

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

  function toggle(path: string) {
    setOpen((current) => ({ ...current, [path]: !current[path] }));
  }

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
            Open a row to see the next split. Each split adds up to the row above it.
          </p>
          <p style={{ margin: "0 0 22px", fontSize: 14, color: "#57534e" }}>
            Adding the departments gives {money(data.totalExpenses)}. That is larger than the
            general government total because Transport includes the rail corporations and Treasury
            includes administered items. It is not a second official budget result.{" "}
            <a href={data.source.url}>{data.source.title}</a>.
          </p>
          <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
            {data.clusters.map((cluster) => (
              <Row
                key={cluster.id}
                node={{
                  name: cluster.name,
                  expenses: cluster.expenses,
                  capital: cluster.capital,
                  children: cluster.lines,
                }}
                path={cluster.id}
                depth={0}
                open={open}
                onToggle={toggle}
                note={
                  cluster.note ||
                  (cluster.linesSumToHeadline
                    ? ""
                    : "These rows are not added into the headline.")
                }
              />
            ))}
          </ul>
          <h2 style={{ margin: "36px 0 8px", fontSize: 22, fontWeight: 650 }}>
            Construction and other new assets
          </h2>
          <p style={{ margin: "0 0 16px", lineHeight: 1.45, color: "#44403c" }}>
            This is what the NSW government itself pays for new assets in 2026–27: buildings,
            roads, rail, plant and technology. Grants paid to someone else to build stay in the
            department list above.             Open general government for the next split. Those lines add
            up to that row. Open a function to see the construction companies.
            Budget Paper No. 1 also publishes a combined total of{" "}
            {money(data.assets.consolidated)}.
          </p>
          <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
            {data.assets.rows.map((row) => (
              <Row
                key={row.name}
                node={row}
                path={`assets/${row.name}`}
                depth={0}
                open={open}
                onToggle={toggle}
              />
            ))}
          </ul>
          <h2 style={{ margin: "36px 0 8px", fontSize: 22, fontWeight: 650 }}>
            Community Grants
          </h2>
          <p style={{ margin: "0 0 16px", lineHeight: 1.45, color: "#44403c" }}>
            Budget Paper No. 1, Table A.5, is what the general government pays as grants and
            subsidies in 2026–27. The total is {money(data.grants.total)}. It includes community
            groups, households and non-government organisations, and also councils and other
            government bodies. Commonwealth money that NSW only passes on,{" "}
            {money(data.grants.passedOn)}, is not in this total. The two rows add up to the total.
            Open current grants to see who receives them.
          </p>
          <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
            {data.grants.rows.map((row) => (
              <Row
                key={row.name}
                node={row}
                path={`grants/${row.name}`}
                depth={0}
                open={open}
                onToggle={toggle}
              />
            ))}
          </ul>
        </>
      )}
    </main>
  );
}
