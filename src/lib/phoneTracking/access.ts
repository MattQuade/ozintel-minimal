import { NextRequest, NextResponse } from "next/server";
import { findUserByEmail, type User } from "@/lib/users";
import { findPhoneByTrackingToken } from "@/lib/phoneTracking/store";
import {
  decodeSessionEmailCookie,
  SESSION_COOKIE_NAME,
} from "@/lib/sessionCookie";

function bearerToken(req: NextRequest): string {
  const header = req.headers.get("authorization") || "";
  const match = header.match(/^Bearer\s+(\S+)/i);
  return match ? match[1].trim() : "";
}

async function approvedUser(
  email: string
): Promise<{ ok: true; user: User } | { ok: false; response: NextResponse }> {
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

export async function requireTrackingUser(
  req: NextRequest
): Promise<{ ok: true; user: User } | { ok: false; response: NextResponse }> {
  const token = bearerToken(req);
  if (token) {
    const phone = await findPhoneByTrackingToken(token);
    if (!phone?.sharing) {
      return {
        ok: false,
        response: NextResponse.json(
          { success: false, error: "Tracking token is not valid." },
          { status: 401 }
        ),
      };
    }
    return approvedUser(phone.email);
  }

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
  return approvedUser(email);
}
