import { NextResponse } from "next/server";

export function trackingJson(
  body: unknown,
  init?: { status?: number }
): NextResponse {
  const res = NextResponse.json(body, init);
  res.headers.set("Cache-Control", "no-store");
  return res;
}
