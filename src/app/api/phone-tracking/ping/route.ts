import { NextRequest } from "next/server";
import { requireTrackingUser } from "@/lib/phoneTracking/access";
import { parseGpsFix } from "@/lib/phoneTracking/geo";
import { trackingJson } from "@/lib/phoneTracking/http";
import { publicPhone, recordPhoneFix } from "@/lib/phoneTracking/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const access = await requireTrackingUser(req);
  if (!access.ok) return access.response;
  const body = await req.json().catch(() => null);
  const fix = parseGpsFix(body);
  if (!fix) {
    return trackingJson(
      {
        success: false,
        error: "Precise GPS is required. Turn on Precise location and try again.",
      },
      { status: 400 }
    );
  }
  const phone = await recordPhoneFix(access.user.email, access.user.name, fix);
  if (!phone?.sharing) {
    return trackingJson(
      { success: false, error: "Start sharing before sending GPS." },
      { status: 409 }
    );
  }
  return trackingJson({ success: true, phone: publicPhone(phone) });
}
