import { NextRequest, NextResponse } from "next/server";
import { requireApprovedUser } from "@/lib/locationShare/access";
import {
  listSharesForViewer,
  publicShare,
  readDriverShare,
} from "@/lib/locationShare/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Driver share status, plus any live shares this login is allowed to watch. */
export async function GET(req: NextRequest) {
  const access = await requireApprovedUser(req);
  if (!access.ok) return access.response;

  const mine = await readDriverShare(access.user.email);
  const watching = await listSharesForViewer(access.user.email);

  return NextResponse.json(
    {
      success: true,
      sharing: mine?.active ? publicShare(mine) : null,
      watching: watching.map(publicShare),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
