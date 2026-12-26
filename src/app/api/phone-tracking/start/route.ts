import { NextRequest } from "next/server";
import { requireTrackingUser } from "@/lib/phoneTracking/access";
import { trackingJson } from "@/lib/phoneTracking/http";
import { publicPhone, startPhoneShare } from "@/lib/phoneTracking/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const access = await requireTrackingUser(req);
  if (!access.ok) return access.response;
  const started = await startPhoneShare(access.user.email, access.user.name);
  return trackingJson({
    success: true,
    phone: publicPhone(started.phone),
    token: started.token,
  });
}
