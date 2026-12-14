import { NextRequest, NextResponse } from "next/server";
import { findUserByEmail } from "@/lib/users";
import { SESSION_COOKIE_NAME } from "@/lib/sessionCookie";
import {
  isLegalAcceptKind,
  readLegalAccept,
  setLegalAccept,
} from "@/lib/legalAccept";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "no-store" };

function readEmail(req: NextRequest): string {
  const raw = req.cookies.get(SESSION_COOKIE_NAME)?.value || "";
  if (!raw) return "";
  try {
    return decodeURIComponent(raw).trim().toLowerCase();
  } catch {
    return raw.trim().toLowerCase();
  }
}

async function accountEmail(req: NextRequest): Promise<string> {
  const email = readEmail(req);
  if (!email) return "";
  const user = await findUserByEmail(email);
  if (!user || user.status === "blocked") return "";
  return user.email.trim().toLowerCase();
}

function flags(record: { terms: string; agreement: string; privacy: string }) {
  return {
    terms: Boolean(record.terms),
    agreement: Boolean(record.agreement),
    privacy: Boolean(record.privacy),
  };
}

export async function GET(req: NextRequest) {
  const email = await accountEmail(req);
  if (!email) {
    return NextResponse.json(
      { success: false, error: "Restore your account on the home page first." },
      { status: 401, headers: noStore }
    );
  }
  const record = await readLegalAccept(email);
  return NextResponse.json(
    { success: true, accepted: flags(record) },
    { headers: noStore }
  );
}

export async function POST(req: NextRequest) {
  const email = await accountEmail(req);
  if (!email) {
    return NextResponse.json(
      { success: false, error: "Restore your account on the home page first." },
      { status: 401, headers: noStore }
    );
  }
  const body = await req.json().catch(() => ({}));
  const kind = String(body.kind || "");
  if (!isLegalAcceptKind(kind)) {
    return NextResponse.json(
      { success: false, error: "Unknown document." },
      { status: 400, headers: noStore }
    );
  }
  const record = await setLegalAccept(email, kind, Boolean(body.accepted));
  return NextResponse.json(
    { success: true, accepted: flags(record) },
    { headers: noStore }
  );
}
