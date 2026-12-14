import { promises as fs } from "fs";
import path from "path";
import { getLegalAcceptPath } from "@/lib/dataPaths";

export type LegalAcceptKind = "terms" | "agreement" | "privacy";

export type LegalAcceptRecord = {
  email: string;
  terms: string;
  agreement: string;
  privacy: string;
};

const KINDS: LegalAcceptKind[] = ["terms", "agreement", "privacy"];

function empty(email: string): LegalAcceptRecord {
  return { email, terms: "", agreement: "", privacy: "" };
}

async function readAll(): Promise<LegalAcceptRecord[]> {
  try {
    const raw = await fs.readFile(getLegalAcceptPath(), "utf8");
    const parsed = JSON.parse(raw) as { acceptances?: unknown };
    const rows = Array.isArray(parsed.acceptances) ? parsed.acceptances : [];
    return rows.flatMap((row) => {
      if (!row || typeof row !== "object") return [];
      const item = row as Partial<LegalAcceptRecord>;
      const email = String(item.email || "").trim().toLowerCase();
      if (!email) return [];
      return [
        {
          email,
          terms: String(item.terms || ""),
          agreement: String(item.agreement || ""),
          privacy: String(item.privacy || ""),
        },
      ];
    });
  } catch {
    return [];
  }
}

async function writeAll(rows: LegalAcceptRecord[]) {
  const filePath = getLegalAcceptPath();
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  const tmp = `${filePath}.${process.pid}.tmp`;
  await fs.writeFile(tmp, JSON.stringify({ acceptances: rows }, null, 2), "utf8");
  await fs.rename(tmp, filePath);
}

export function isLegalAcceptKind(value: string): value is LegalAcceptKind {
  return KINDS.includes(value as LegalAcceptKind);
}

export async function readLegalAccept(email: string): Promise<LegalAcceptRecord> {
  const key = email.trim().toLowerCase();
  const rows = await readAll();
  return rows.find((row) => row.email === key) || empty(key);
}

export async function setLegalAccept(
  email: string,
  kind: LegalAcceptKind,
  accepted: boolean
): Promise<LegalAcceptRecord> {
  const key = email.trim().toLowerCase();
  const rows = await readAll();
  const index = rows.findIndex((row) => row.email === key);
  const current = index >= 0 ? rows[index] : empty(key);
  const next: LegalAcceptRecord = {
    ...current,
    email: key,
    [kind]: accepted ? new Date().toISOString() : "",
  };
  if (index >= 0) rows[index] = next;
  else rows.push(next);
  await writeAll(rows);
  return next;
}
