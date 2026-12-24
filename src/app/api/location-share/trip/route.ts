import { NextRequest, NextResponse } from "next/server";
import { requireApprovedUser } from "@/lib/locationShare/access";
import {
  publicTrip,
  readMattTripLog,
  tripLogEnabledFor,
} from "@/lib/locationShare/tripLog";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Matt Quade's trip log. Other accounts cannot read it. */
export async function GET(req: NextRequest) {
  const access = await requireApprovedUser(req);
  if (!access.ok) return access.response;
  if (!tripLogEnabledFor(access.user.email)) {
    return NextResponse.json(
      { success: false, error: "Trip log is only on for Matt Quade." },
      { status: 403 }
    );
  }

  const store = await readMattTripLog();
  return NextResponse.json(
    {
      success: true,
      latest: store.latest ? publicTrip(store.latest) : null,
      previous: store.previous ? publicTrip(store.previous) : null,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
