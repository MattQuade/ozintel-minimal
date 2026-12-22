import { NextRequest, NextResponse } from "next/server";
import { requireApprovedUser } from "@/lib/locationShare/access";
import { publicShare, startDriverShare } from "@/lib/locationShare/store";
import { matchUserForRestore, readUsersFast } from "@/lib/users";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Start sharing this phone with one approved OzIntel user. */
export async function POST(req: NextRequest) {
  const access = await requireApprovedUser(req);
  if (!access.ok) return access.response;

  const body = (await req.json().catch(() => ({}))) as { viewer?: unknown };
  const query = String(body.viewer || "").trim();
  if (!query) {
    return NextResponse.json(
      { success: false, error: "Enter the designated person’s email, phone, or exact name." },
      { status: 400 }
    );
  }

  const users = await readUsersFast();
  const viewer = matchUserForRestore(query, users);
  if (!viewer || viewer.status !== "approved") {
    return NextResponse.json(
      {
        success: false,
        error: "That person needs an approved OzIntel account. Use their signup email, phone, or exact full name.",
      },
      { status: 404 }
    );
  }
  if (viewer.email.trim().toLowerCase() === access.user.email.trim().toLowerCase()) {
    return NextResponse.json(
      { success: false, error: "Choose someone else to watch the truck." },
      { status: 400 }
    );
  }

  const share = await startDriverShare({
    driverEmail: access.user.email,
    driverName: access.user.name,
    viewerEmail: viewer.email,
    viewerName: viewer.name,
  });

  return NextResponse.json({ success: true, sharing: publicShare(share) });
}
