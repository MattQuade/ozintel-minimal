import { NextRequest, NextResponse } from "next/server";
import { requireTrackingUser } from "@/lib/phoneTracking/access";
import { listTrackedPhones, publicPhone } from "@/lib/phoneTracking/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const access = await requireTrackingUser(req);
  if (!access.ok) return access.response;
  const phones = await listTrackedPhones();
  return NextResponse.json({
    success: true,
    me: { email: access.user.email, name: access.user.name },
    phones: phones.map(publicPhone),
  });
}
