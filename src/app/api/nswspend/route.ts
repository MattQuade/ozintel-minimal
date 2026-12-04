import { NextRequest, NextResponse } from "next/server";
import {
  CONSTRUCTION_AWARD_NOTE,
  CONSTRUCTION_AWARDS,
} from "@/lib/nswSpend/constructionAwards";
import {
  NSW_ASSET_PURCHASES,
  NSW_COMMUNITY_GRANTS,
  NSW_SPEND_CLUSTERS,
  NSW_SPEND_SOURCE,
  clusterCapital,
  clusterExpenses,
  totalClusterExpenses,
  type SpendNode,
} from "@/lib/nswSpend/budget2026";
import { SESSION_COOKIE_NAME } from "@/lib/sessionCookie";
import { findUserByEmail, isPlatformAdminEmail } from "@/lib/users";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function readEmail(req: NextRequest): string {
  const raw = req.cookies.get(SESSION_COOKIE_NAME)?.value || "";
  if (!raw) return "";
  try {
    return decodeURIComponent(raw).trim();
  } catch {
    return raw.trim();
  }
}

export async function GET(req: NextRequest) {
  const email = readEmail(req);
  if (!email) {
    return NextResponse.json({ success: false, error: "Sign in required." }, { status: 401 });
  }

  const user = await findUserByEmail(email);
  if (!user || user.status !== "approved" || !isPlatformAdminEmail(user.email)) {
    return NextResponse.json({ success: false, error: "This page is private." }, { status: 403 });
  }

  const publishNode = (node: SpendNode): SpendNode => ({
    name: node.name,
    expenses: node.expenses,
    children: node.children?.map(publishNode),
  });

  const clusters = NSW_SPEND_CLUSTERS.map((cluster) => ({
    id: cluster.id,
    name: cluster.name,
    note: cluster.note || "",
    expenses: clusterExpenses(cluster),
    capital: clusterCapital(cluster),
    lines: [...cluster.lines]
      .sort((a, b) => b.expenses - a.expenses)
      .map((line) => ({
        name: line.name,
        expenses: line.expenses,
        capital: line.capital,
        children: line.children?.map(publishNode) || [],
      })),
    linesSumToHeadline: typeof cluster.publishedExpenses !== "number",
  })).sort((a, b) => b.expenses - a.expenses);

  return NextResponse.json({
    success: true,
    source: NSW_SPEND_SOURCE,
    totalExpenses: totalClusterExpenses(),
    clusters,
    assets: {
      consolidated: NSW_ASSET_PURCHASES.consolidated,
      rows: [
        {
          name: "General government",
          expenses: NSW_ASSET_PURCHASES.generalGovernment,
          children: [...NSW_ASSET_PURCHASES.functions]
            .sort((a, b) => b.amount - a.amount)
            .map((row) => {
              const companies = CONSTRUCTION_AWARDS[row.name] || [];
              return {
                name: row.name,
                expenses: row.amount,
                note: companies.length ? CONSTRUCTION_AWARD_NOTE : "",
                children: companies.map((company) => ({
                  name: company.name,
                  expenses: company.amount,
                  children: company.contracts.map((contract) => ({
                    name: contract.name,
                    expenses: contract.amount,
                  })),
                })),
              };
            }),
        },
        {
          name: "Government businesses",
          expenses: NSW_ASSET_PURCHASES.businesses,
          hint: "State-owned rail, water and electricity.",
        },
      ],
    },
    grants: {
      total: NSW_COMMUNITY_GRANTS.total,
      passedOn: NSW_COMMUNITY_GRANTS.passedOn,
      rows: [
        {
          name: "Current grants and subsidies",
          expenses: NSW_COMMUNITY_GRANTS.current.total,
          children: [...NSW_COMMUNITY_GRANTS.current.recipients]
            .sort((a, b) => b.amount - a.amount)
            .map((row) => ({ name: row.name, expenses: row.amount })),
        },
        {
          name: "Capital grants and subsidies",
          expenses: NSW_COMMUNITY_GRANTS.capital.total,
          hint: capitalGrantHint(),
        },
      ],
    },
  });
}

function capitalGrantHint(): string {
  const parts = [...NSW_COMMUNITY_GRANTS.capital.recipients].sort(
    (a, b) => b.amount - a.amount
  );
  const names = parts.map((row, index) => {
    const name = index === 0 ? row.name : row.name.charAt(0).toLowerCase() + row.name.slice(1);
    return `${name} ${grantMoney(row.amount)}`;
  });
  const listed =
    names.length < 2
      ? names.join("")
      : `${names.slice(0, -1).join(", ")}, and ${names[names.length - 1]}`;
  const published = parts.reduce((sum, row) => sum + row.amount, 0);
  const gap = published - NSW_COMMUNITY_GRANTS.capital.total;
  return `${listed}. Those published amounts come to ${grantMoney(published)}, ${grantMoney(gap)} above this row.`;
}

function grantMoney(millions: number): string {
  const [whole, frac] = millions.toFixed(1).split(".");
  return `$${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}.${frac}m`;
}
