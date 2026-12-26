import { NextRequest, NextResponse } from "next/server";
import { requireTrackingUser } from "@/lib/phoneTracking/access";
import { isPreciseFix } from "@/lib/phoneTracking/geo";
import { publicPhone, recordPhoneFix } from "@/lib/phoneTracking/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const access = await requireTrackingUser(req);
  if (!access.ok) return access.response;
  const body = (await req.json().catch(() => null)) as
    | { lat?: number; lng?: number; accuracy?: number | null; at?: number }
    | null;
  const fix = {
    lat: Number(body?.lat),
    lng: Number(body?.lng),
    accuracy:
      body?.accuracy == null || body.accuracy === undefined
        ? null
        : Number(body.accuracy),
    at: Number(body?.at) || Date.now(),
  };
  if (!isPreciseFix(fix)) {
    return NextResponse.json(
      {
        success: false,
        error: "Precise GPS is required. Turn on Precise location and try again.",
      },
      { status: 400 }
    );
  }
  const phone = await recordPhoneFix(access.user.email, access.user.name, fix);
  if (!phone?.sharing) {
    return NextResponse.json(
      { success: false, error: "Start sharing before sending GPS." },
      { status: 409 }
    );
  }
  return NextResponse.json({ success: true, phone: publicPhone(phone) });
}
