import { NextRequest, NextResponse } from "next/server";
import {
  adminConfigured,
  adminCredentialsMatch,
  readAdminCookie,
  setAdminCookie,
} from "@/lib/adminAuth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "no-store" };

export async function GET(req: NextRequest) {
  return NextResponse.json(
    { success: true, authenticated: readAdminCookie(req) },
    { headers: noStore }
  );
}

export async function POST(req: NextRequest) {
  if (!adminConfigured()) {
    return NextResponse.json(
      {
        success: false,
        error: "Admin login is not set up on the server yet.",
      },
      { status: 503, headers: noStore }
    );
  }
  const body = await req.json().catch(() => ({}));
  const email = String(body.email || "");
  const password = String(body.password || "");
  if (!adminCredentialsMatch(email, password)) {
    return NextResponse.json(
      { success: false, error: "Invalid admin credentials." },
      { status: 401, headers: noStore }
    );
  }
  const res = NextResponse.json(
    { success: true, authenticated: true },
    { headers: noStore }
  );
  setAdminCookie(res);
  return res;
}
