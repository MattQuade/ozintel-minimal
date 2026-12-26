import { NextRequest } from "next/server";
import { requireTrackingUser } from "@/lib/phoneTracking/access";
import { trackingJson } from "@/lib/phoneTracking/http";
import { listTrackedPhones, publicPhone } from "@/lib/phoneTracking/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const access = await requireTrackingUser(req);
  if (!access.ok) return access.response;
  const phones = await listTrackedPhones();
  return trackingJson({
    success: true,
    me: {
      email: access.user.email.trim().toLowerCase(),
      name: access.user.name,
    },
    phones: phones.map(publicPhone),
  });
}
