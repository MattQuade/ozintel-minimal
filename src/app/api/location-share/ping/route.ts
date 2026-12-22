import { NextRequest, NextResponse } from "next/server";
import { requireApprovedUser } from "@/lib/locationShare/access";
import { parseFix, publicShare, recordDriverFix } from "@/lib/locationShare/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** One GPS fix from the sharing phone. Native background posts use this too. */
export async function POST(req: NextRequest) {
  const access = await requireApprovedUser(req);
  if (!access.ok) return access.response;

  const body = (await req.json().catch(() => ({}))) as {
    lat?: unknown;
    lng?: unknown;
    accuracy?: unknown;
  };
  const fix = parseFix(body);
  if (!fix) {
    return NextResponse.json(
      { success: false, error: "Location is missing." },
      { status: 400 }
    );
  }

  const result = await recordDriverFix(access.user.email, fix);
  if (!result.ok) {
    return NextResponse.json(
      { success: false, error: result.error },
      { status: result.status }
    );
  }

  return NextResponse.json({
    success: true,
    skipped: result.skipped,
    sharing: publicShare(result.share),
  });
}
