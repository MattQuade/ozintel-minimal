import { NextRequest, NextResponse } from "next/server";
import {
  decodeSessionEmailCookie,
  SESSION_COOKIE_NAME,
} from "@/lib/sessionCookie";
import { findUserByEmail, type User } from "@/lib/users";

export function readSessionEmail(req: NextRequest): string {
  const raw = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (!raw) return "";
  return decodeSessionEmailCookie(raw).toLowerCase();
}

export async function requireApprovedUser(
  req: NextRequest
): Promise<{ ok: true; user: User } | { ok: false; response: NextResponse }> {
  const email = readSessionEmail(req);
  if (!email) {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, error: "Restore your account first." },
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
        { success: false, error: "Account is not approved." },
        { status: 403 }
      ),
    };
  }
  return { ok: true, user };
}
