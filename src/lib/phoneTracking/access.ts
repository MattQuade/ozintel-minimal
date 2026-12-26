import { NextRequest, NextResponse } from "next/server";
import { findUserByEmail, type User } from "@/lib/users";
import {
  decodeSessionEmailCookie,
  SESSION_COOKIE_NAME,
} from "@/lib/sessionCookie";

export async function requireTrackingUser(
  req: NextRequest
): Promise<{ ok: true; user: User } | { ok: false; response: NextResponse }> {
  const raw = req.cookies.get(SESSION_COOKIE_NAME)?.value || "";
  const email = decodeSessionEmailCookie(raw).trim().toLowerCase();
  if (!email) {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, error: "Restore your account on the home page first." },
        { status: 401 }
      ),
    };
  }
  const user = await findUserByEmail(email);
  if (!user) {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, error: "Account not found." },
        { status: 401 }
      ),
    };
  }
  if (user.status !== "approved") {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, error: "Account must be approved to use Tracking." },
        { status: 403 }
      ),
    };
  }
  return { ok: true, user };
}
