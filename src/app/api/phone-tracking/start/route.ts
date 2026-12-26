import { NextRequest, NextResponse } from "next/server";
import { requireTrackingUser } from "@/lib/phoneTracking/access";
import { publicPhone, startPhoneShare } from "@/lib/phoneTracking/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const access = await requireTrackingUser(req);
  if (!access.ok) return access.response;
  const phone = await startPhoneShare(access.user.email, access.user.name);
  return NextResponse.json({ success: true, phone: publicPhone(phone) });
}
