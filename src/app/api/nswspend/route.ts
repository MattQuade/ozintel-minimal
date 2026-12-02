import { NextRequest, NextResponse } from "next/server";
import {
  CONSTRUCTION_AWARD_NOTE,
  CONSTRUCTION_AWARDS,
} from "@/lib/nswSpend/constructionAwards";
import {
  NSW_ASSET_PURCHASES,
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
  });
}
