import { NextRequest } from "next/server";
import { requireTrackingUser } from "@/lib/phoneTracking/access";
import { trackingJson } from "@/lib/phoneTracking/http";
import { publicPhone, stopPhoneShare } from "@/lib/phoneTracking/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const access = await requireTrackingUser(req);
  if (!access.ok) return access.response;
  const phone = await stopPhoneShare(access.user.email);
  return trackingJson({
    success: true,
    phone: phone ? publicPhone(phone) : null,
  });
}
