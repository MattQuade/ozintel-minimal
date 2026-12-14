import { createHash, createHmac, timingSafeEqual } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { PLATFORM_ADMIN_EMAIL } from "@/lib/users";

export const ADMIN_COOKIE_NAME = "ozintel_admin";
const MAX_AGE = 60 * 60 * 24 * 30;

type AdminPayload = {
  email: string;
  scope: "admin";
  exp: number;
};

function adminPassword(): string {
  return process.env.OZINTEL_ADMIN_PASSWORD?.trim() || "";
}

export function adminConfigured(): boolean {
  return adminPassword().length >= 8;
}

function digest(value: string): Buffer {
  return createHash("sha256").update(value).digest();
}

export function adminCredentialsMatch(email: string, password: string): boolean {
  if (!adminConfigured()) return false;
  const emailOk =
    String(email || "").trim().toLowerCase() === PLATFORM_ADMIN_EMAIL;
  const passwordOk = timingSafeEqual(
    digest(String(password || "")),
    digest(adminPassword())
  );
  return emailOk && passwordOk;
}

function sign(body: string): string {
  return createHmac("sha256", adminPassword()).update(body).digest("base64url");
}

function encodeAdminCookie(): string {
  const payload: AdminPayload = {
    email: PLATFORM_ADMIN_EMAIL,
    scope: "admin",
    exp: Math.floor(Date.now() / 1000) + MAX_AGE,
  };
  const body = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  return `${body}.${sign(body)}`;
}

export function readAdminCookie(req: NextRequest): boolean {
  if (!adminConfigured()) return false;
  const token = req.cookies.get(ADMIN_COOKIE_NAME)?.value || "";
  const [body, sig] = token.split(".");
  if (!body || !sig) return false;
  const expected = sign(body);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return false;
  try {
    const payload = JSON.parse(
      Buffer.from(body, "base64url").toString("utf8")
    ) as AdminPayload;
    if (payload.scope !== "admin") return false;
    if (payload.email !== PLATFORM_ADMIN_EMAIL) return false;
    if (payload.exp < Math.floor(Date.now() / 1000)) return false;
    return true;
  } catch {
    return false;
  }
}

export function setAdminCookie(res: NextResponse) {
  res.cookies.set(ADMIN_COOKIE_NAME, encodeAdminCookie(), {
    httpOnly: true,
    sameSite: "lax",
    secure: true,
    path: "/",
    maxAge: MAX_AGE,
  });
}

export function requireAdmin(
  req: NextRequest
): { ok: true } | { ok: false; response: NextResponse } {
  if (!readAdminCookie(req)) {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, error: "Admin login required." },
        { status: 401, headers: { "Cache-Control": "no-store" } }
      ),
    };
  }
  return { ok: true };
}
