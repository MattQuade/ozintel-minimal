import { NextRequest, NextResponse } from "next/server";
import { requireApprovedUser } from "@/lib/locationShare/access";
import { stopDriverShare } from "@/lib/locationShare/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Stop sharing this phone. The designated viewer loses the live position. */
export async function POST(req: NextRequest) {
  const access = await requireApprovedUser(req);
  if (!access.ok) return access.response;
  await stopDriverShare(access.user.email);
  return NextResponse.json({ success: true, sharing: null });
}
