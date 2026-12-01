import { createHash, createHmac, randomBytes, timingSafeEqual } from "crypto";
import { promises as fs } from "fs";
import path from "path";
import {
  getBankFeedArchivePath,
  getBankFeedFilePath,
  getBankFeedInboxPath,
  getBankFeedIndexPath,
} from "@/lib/dataPaths";
import { toIsoDateInput } from "@/lib/accounting/dates";
import {
  readImportBatch,
  removeImportBatchLines,
  type ImportBatchLine,
} from "@/lib/accounting/importBatch";
import { round2 } from "@/lib/accounting/invoiceMath";
import { type BankAccount } from "@/lib/accounting/store";

const TOKEN_RE = /^[A-Za-z0-9_-]{32,128}$/;
const MAX_SEEN_DELIVERIES = 100;
const SIGNATURE_MAX_AGE_SEC = 300;

const ZERO_DECIMAL = new Set([
  "bif",
  "clp",
  "djf",
  "gnf",
  "jpy",
  "kmf",
  "krw",
  "mga",
  "pyg",
  "rwf",
  "ugx",
  "vnd",
  "vuv",
  "xaf",
  "xof",
  "xpf",
]);

export type BankFeedConfig = {
  token: string;
  signingSecret: string;
  createdAt: string;
  accountMap: Record<string, string>;
  seenDeliveryIds: string[];
};

export type FeedBankChoice = {
  bankAccountId: string;
  bankAccountName: string;
  /** Set when this Redbark account has no OzIntel bank account yet. */
  create?: { id: string; name: string };
};

export type FeedRow = {
  providerId: string;
  accountKey: string;
  accountName: string;
  date: string;
  amount: number;
  description: string;
};

export function isFeedToken(token: string): boolean {
  return TOKEN_RE.test(String(token || ""));
}

export function hashFeedToken(token: string): string {
  return createHash("sha256").update(String(token || "")).digest("hex");
}

export function newFeedToken(): string {
  return randomBytes(32).toString("base64url");
}

export function feedBankId(accountKey: string): string {
  const safe = String(accountKey || "").replace(/[^a-zA-Z0-9]/g, "").slice(0, 24);
  return `feed-${safe || "account"}`;
}

/** Redbark sends minor units. AUD 4550 is $45.50. A debit is already negative. */
export function minorUnitsToAmount(
  minor: unknown,
  currency: unknown
): number | null {
  const n = typeof minor === "number" ? minor : Number(minor);
  if (!Number.isFinite(n)) return null;
  const code = String(currency || "aud").trim().toLowerCase();
  if (ZERO_DECIMAL.has(code)) return round2(n);
  return round2(n / 100);
}

export function feedDescription(txn: Record<string, unknown>): string {
  const main = String(txn.description || txn.merchant_name || "").trim();
  const extra = String(txn.extended_description || "").trim();
  const ref = String(txn.reference || "").trim();
  const parts = [main];
  if (extra && extra.toLowerCase() !== main.toLowerCase()) parts.push(extra);
  if (ref && !main.toLowerCase().includes(ref.toLowerCase())) parts.push(ref);
  const text = parts.filter(Boolean).join(" ").replace(/\s+/g, " ").trim();
  return (text || "Bank transaction").slice(0, 500);
}

export function feedDate(txn: Record<string, unknown>): string {
  const local = String(txn.local_date || "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(local)) return local;
  const raw = String(txn.transaction_date || txn.post_date || "").trim();
  return toIsoDateInput(raw);
}

/**
 * Posted bank rows only. Pending lines are skipped because a later posted
 * copy can arrive under a different id.
 */
export function redbarkFeedRows(payload: unknown): {
  eventType: string;
  deliveryId: string;
  rows: FeedRow[];
  pending: number;
} {
  const event =
    payload && typeof payload === "object"
      ? (payload as Record<string, unknown>)
      : {};
  const eventType = String(event.type || "");
  const deliveryId = String(event.id || "").trim();
  if (eventType !== "transactions.synced") {
    return { eventType, deliveryId, rows: [], pending: 0 };
  }
  const data =
    event.data && typeof event.data === "object"
      ? (event.data as Record<string, unknown>)
      : {};
  const incoming = [
    ...(Array.isArray(data.new) ? data.new : []),
    ...(Array.isArray(data.updated) ? data.updated : []),
  ];
  const rows: FeedRow[] = [];
  let pending = 0;
  const seen = new Set<string>();
  for (const item of incoming) {
    if (!item || typeof item !== "object") continue;
    const txn = item as Record<string, unknown>;
    const status = String(txn.status || "posted").trim().toLowerCase();
    if (status !== "posted") {
      pending += 1;
      continue;
    }
    const providerId = String(txn.id || "").trim();
    if (providerId && seen.has(providerId)) continue;
    if (providerId) seen.add(providerId);
    const amount = minorUnitsToAmount(txn.amount, txn.currency);
    const date = feedDate(txn);
    if (amount == null || !date) continue;
    const accountKey = String(
      txn.account_public_id || txn.account_id || ""
    ).trim();
    const accountName = String(txn.account_name || txn.account || "").trim();
    rows.push({
      providerId,
      accountKey: accountKey || accountName || "account",
      accountName: accountName || "Bank feed",
      date,
      amount,
      description: feedDescription(txn),
    });
  }
  return { eventType, deliveryId, rows, pending };
}

export function matchFeedBankAccount(
  accounts: Array<Pick<BankAccount, "id" | "name">>,
  accountMap: Record<string, string>,
  row: Pick<FeedRow, "accountKey" | "accountName">
): FeedBankChoice {
  const mapped = String(accountMap[row.accountKey] || "").trim();
  const mappedAccount = accounts.find((account) => account.id === mapped);
  if (mappedAccount) {
    return {
      bankAccountId: mappedAccount.id,
      bankAccountName: mappedAccount.name,
    };
  }
  const wanted = row.accountName.trim().toLowerCase();
  const named = accounts.filter(
    (account) => account.name.trim().toLowerCase() === wanted && wanted
  );
  if (named.length === 1) {
    return { bankAccountId: named[0].id, bankAccountName: named[0].name };
  }
  const id = feedBankId(row.accountKey);
  const existing = accounts.find((account) => account.id === id);
  if (existing) {
    return { bankAccountId: existing.id, bankAccountName: existing.name };
  }
  return {
    bankAccountId: id,
    bankAccountName: row.accountName || "Bank feed",
    create: { id, name: row.accountName || "Bank feed" },
  };
}

export function verifyRedbarkSignature(opts: {
  secret: string;
  timestamp: string;
  signature: string;
  rawBody: string;
  nowMs?: number;
}): { ok: true } | { ok: false; reason: "missing" | "stale" | "mismatch" } {
  const secret = String(opts.secret || "");
  const timestamp = String(opts.timestamp || "").trim();
  const signature = String(opts.signature || "").trim();
  if (!secret || !timestamp || !signature) return { ok: false, reason: "missing" };
  const seconds = Number(timestamp);
  if (!Number.isFinite(seconds)) return { ok: false, reason: "stale" };
  const now = (opts.nowMs ?? Date.now()) / 1000;
  if (Math.abs(now - seconds) > SIGNATURE_MAX_AGE_SEC) {
    return { ok: false, reason: "stale" };
  }
  const expected = `sha256=${createHmac("sha256", secret)
    .update(`${timestamp}.${opts.rawBody}`)
    .digest("hex")}`;
  const left = Buffer.from(signature);
  const right = Buffer.from(expected);
  if (left.length !== right.length || !timingSafeEqual(left, right)) {
    return { ok: false, reason: "mismatch" };
  }
  return { ok: true };
}

function emptyConfig(): BankFeedConfig {
  return {
    token: "",
    signingSecret: "",
    createdAt: "",
    accountMap: {},
    seenDeliveryIds: [],
  };
}

export async function readBankFeedConfig(): Promise<BankFeedConfig> {
  try {
    const raw = await fs.readFile(getBankFeedFilePath(), "utf8");
    const parsed = JSON.parse(raw || "{}") as Partial<BankFeedConfig>;
    const accountMap =
      parsed.accountMap && typeof parsed.accountMap === "object"
        ? Object.fromEntries(
            Object.entries(parsed.accountMap).map(([key, value]) => [
              String(key),
              String(value || ""),
            ])
          )
        : {};
    return {
      token: String(parsed.token || ""),
      signingSecret: String(parsed.signingSecret || ""),
      createdAt: String(parsed.createdAt || ""),
      accountMap,
      seenDeliveryIds: Array.isArray(parsed.seenDeliveryIds)
        ? parsed.seenDeliveryIds.map((id) => String(id || "")).filter(Boolean)
        : [],
    };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return emptyConfig();
    throw error;
  }
}

async function writeBankFeedConfig(config: BankFeedConfig) {
  const target = getBankFeedFilePath();
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(target, JSON.stringify(config, null, 2), "utf8");
}

async function readFeedIndex(): Promise<Record<string, string>> {
  try {
    const raw = await fs.readFile(getBankFeedIndexPath(), "utf8");
    const parsed = JSON.parse(raw || "{}");
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const out: Record<string, string> = {};
    for (const [key, value] of Object.entries(parsed)) {
      const email = String(value || "").trim().toLowerCase();
      if (email.includes("@")) out[key] = email;
    }
    return out;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return {};
    throw error;
  }
}

async function writeFeedIndex(index: Record<string, string>) {
  const target = getBankFeedIndexPath();
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(target, JSON.stringify(index, null, 2), "utf8");
}

export async function ownerEmailForFeedToken(
  token: string
): Promise<string | null> {
  if (!isFeedToken(token)) return null;
  const index = await readFeedIndex();
  return index[hashFeedToken(token)] || null;
}

async function rememberToken(email: string, token: string) {
  const index = await readFeedIndex();
  const owner = email.trim().toLowerCase();
  const next: Record<string, string> = {};
  for (const [hash, stored] of Object.entries(index)) {
    if (stored !== owner) next[hash] = stored;
  }
  next[hashFeedToken(token)] = owner;
  await writeFeedIndex(next);
}

/** Create the address once. A later call returns the same address. */
export async function ensureBankFeed(email: string): Promise<BankFeedConfig> {
  const current = await readBankFeedConfig();
  if (isFeedToken(current.token)) {
    const index = await readFeedIndex();
    const owner = email.trim().toLowerCase();
    if (index[hashFeedToken(current.token)] !== owner) {
      await rememberToken(email, current.token);
    }
    return current;
  }
  const config: BankFeedConfig = {
    ...emptyConfig(),
    token: newFeedToken(),
    createdAt: new Date().toISOString(),
  };
  await writeBankFeedConfig(config);
  await rememberToken(email, config.token);
  return config;
}

export async function rotateBankFeedToken(email: string): Promise<BankFeedConfig> {
  const current = await readBankFeedConfig();
  const config: BankFeedConfig = {
    ...current,
    token: newFeedToken(),
    createdAt: current.createdAt || new Date().toISOString(),
  };
  await writeBankFeedConfig(config);
  await rememberToken(email, config.token);
  return config;
}

export async function saveBankFeedSecret(secret: string): Promise<BankFeedConfig> {
  const trimmed = String(secret || "").trim();
  if (trimmed.length < 8 || trimmed.length > 200) {
    throw new Error("Paste the signing secret from Redbark.");
  }
  const current = await readBankFeedConfig();
  if (!isFeedToken(current.token)) {
    throw new Error("Create the feed address first.");
  }
  const config = { ...current, signingSecret: trimmed };
  await writeBankFeedConfig(config);
  return config;
}

export function secretHint(secret: string): string {
  const value = String(secret || "");
  if (value.length < 4) return "";
  return value.slice(-4);
}

export type FeedInboxLine = {
  id: string;
  providerId: string;
  accountKey: string;
  accountName: string;
  date: string;
  amount: number;
  description: string;
  addedAt: string;
};

export type FeedInboxGroup = {
  accountName: string;
  count: number;
  bankAccountId: string;
  bankAccountName: string;
  ready: boolean;
  lines: Array<Pick<FeedInboxLine, "id" | "date" | "description" | "amount">>;
};

/** Split the test list by Redbark account. An account not in OzIntel stays unmatched. */
export function groupFeedInbox(
  lines: FeedInboxLine[],
  accounts: Array<Pick<BankAccount, "id" | "name">>,
  accountMap: Record<string, string>,
  preview = 20
): FeedInboxGroup[] {
  const buckets = new Map<string, FeedInboxLine[]>();
  for (const line of lines) {
    const name = line.accountName.trim() || "Bank feed";
    const key = name.toLowerCase();
    const bucket = buckets.get(key) || [];
    bucket.push(line);
    buckets.set(key, bucket);
  }
  return [...buckets.values()]
    .map((rows) => {
      const named = rows.find((line) => line.accountKey) || rows[0];
      const choice = matchFeedBankAccount(accounts, accountMap, {
        accountKey: named.accountKey || "",
        accountName: named.accountName,
      });
      const ready = !choice.create && accounts.some((account) => account.id === choice.bankAccountId);
      const shown = [...rows]
        .sort(
          (a, b) =>
            b.date.localeCompare(a.date) || b.addedAt.localeCompare(a.addedAt)
        )
        .slice(0, preview);
      return {
        accountName: named.accountName.trim() || "Bank feed",
        count: rows.length,
        bankAccountId: ready ? choice.bankAccountId : "",
        bankAccountName: ready ? choice.bankAccountName : "",
        ready,
        lines: shown.map((line) => ({
          id: line.id,
          date: line.date,
          description: line.description,
          amount: line.amount,
        })),
      };
    })
    .sort((a, b) => a.accountName.localeCompare(b.accountName));
}

const PARK_AFTER = "2026-11-29T13:00:00.000Z";
const PARK_BEFORE = "2026-11-30T01:10:00.000Z";
const PARK_ACCOUNTS = new Set(["2010", "2020"]);
const PARK_NAMES = new Set([
  "nab business everyday account",
  "credit card #9001",
  "nab business account #4091",
  "nab credit card #9497 / 3436",
]);

function inboxIdentity(line: Pick<FeedInboxLine, "providerId" | "accountName" | "date" | "amount" | "description">): string {
  if (line.providerId) return `id:${line.providerId}`;
  return `row:${line.accountName}|${line.date}|${line.amount.toFixed(2)}|${line.description.toLowerCase()}`;
}

export async function readFeedInbox(): Promise<FeedInboxLine[]> {
  try {
    const raw = await fs.readFile(getBankFeedInboxPath(), "utf8");
    const parsed = JSON.parse(raw || "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed.map((line) => ({
      ...(line as FeedInboxLine),
      accountKey: String((line as FeedInboxLine).accountKey || ""),
      accountName: String((line as FeedInboxLine).accountName || "Bank feed"),
    }));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
}

async function writeFeedInbox(lines: FeedInboxLine[]) {
  const target = getBankFeedInboxPath();
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(target, JSON.stringify(lines), "utf8");
}

/** Live feed rows on this date stay in the archive and out of the journal. */
export const FEED_ARCHIVE_THROUGH = "2026-09-30";

export const FEED_ARCHIVE_NOTE =
  "Live feed transactions on or before 30 September 2026. Kept out of the journal so they are not lodged twice.";

export function isArchivedFeedDate(date: string): boolean {
  const raw = String(date || "").trim();
  const iso = /^\d{4}-\d{2}-\d{2}/.test(raw) ? raw.slice(0, 10) : toIsoDateInput(raw);
  return /^\d{4}-\d{2}-\d{2}$/.test(iso) && iso <= FEED_ARCHIVE_THROUGH;
}

type FeedArchiveFile = {
  through: string;
  note: string;
  lines: FeedInboxLine[];
};

export async function readFeedArchive(): Promise<FeedInboxLine[]> {
  try {
    const raw = await fs.readFile(getBankFeedArchivePath(), "utf8");
    const parsed = JSON.parse(raw || "{}") as FeedArchiveFile | FeedInboxLine[];
    const lines = Array.isArray(parsed) ? parsed : parsed.lines;
    if (!Array.isArray(lines)) return [];
    return lines.map((line) => ({
      ...(line as FeedInboxLine),
      accountKey: String((line as FeedInboxLine).accountKey || ""),
      accountName: String((line as FeedInboxLine).accountName || "Bank feed"),
    }));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
}

async function writeFeedArchive(lines: FeedInboxLine[]) {
  const target = getBankFeedArchivePath();
  await fs.mkdir(path.dirname(target), { recursive: true });
  const file: FeedArchiveFile = {
    through: FEED_ARCHIVE_THROUGH,
    note: FEED_ARCHIVE_NOTE,
    lines,
  };
  await fs.writeFile(target, JSON.stringify(file), "utf8");
}

/**
 * Move inbox rows on or before 30 September 2026 into the archive file.
 * Does nothing when every stored row is already later than that date.
 */
export async function archiveStoredFeedThroughCutoff(): Promise<number> {
  const inbox = await readFeedInbox();
  const moving = inbox.filter((line) => isArchivedFeedDate(line.date));
  if (!moving.length) return 0;
  const archived = await readFeedArchive();
  const seen = new Set(archived.map(inboxIdentity));
  const extra = moving.filter((line) => {
    const key = inboxIdentity(line);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  await writeFeedArchive([...archived, ...extra]);
  await writeFeedInbox(inbox.filter((line) => !isArchivedFeedDate(line.date)));
  return extra.length;
}

export async function appendFeedInbox(
  rows: FeedRow[],
  now = new Date().toISOString()
): Promise<{ added: number; skipped: number; archived: number }> {
  await archiveStoredFeedThroughCutoff();
  const existing = await readFeedInbox();
  const archived = await readFeedArchive();
  const seen = new Set([...existing, ...archived].map(inboxIdentity));
  const added: FeedInboxLine[] = [];
  const toArchive: FeedInboxLine[] = [];
  let skipped = 0;
  for (const row of rows) {
    const line: FeedInboxLine = {
      id: `feed-${row.providerId || Math.random().toString(36).slice(2, 10)}`,
      providerId: row.providerId,
      accountKey: row.accountKey,
      accountName: row.accountName,
      date: row.date,
      amount: row.amount,
      description: row.description,
      addedAt: now,
    };
    const key = inboxIdentity(line);
    if (seen.has(key)) {
      skipped += 1;
      continue;
    }
    seen.add(key);
    if (isArchivedFeedDate(line.date)) toArchive.push(line);
    else added.push(line);
  }
  if (toArchive.length) await writeFeedArchive([...archived, ...toArchive]);
  if (added.length) await writeFeedInbox([...existing, ...added]);
  return { added: added.length, skipped, archived: toArchive.length };
}

/**
 * Lines already accepted into the live import batch during this morning's
 * sync are moved here so they are not committed to the journal by mistake.
 */
export async function parkLiveFeedLines(): Promise<number> {
  const lines = await readImportBatch();
  const moving = lines.filter((line) => shouldPark(line));
  if (!moving.length) return 0;
  const existing = await readFeedInbox();
  const seen = new Set(existing.map(inboxIdentity));
  const parked: FeedInboxLine[] = [];
  for (const line of moving) {
    const next: FeedInboxLine = {
      id: `parked-${line.id}`,
      providerId: `batch:${line.fingerprint}`,
      accountKey: "",
      accountName: line.bankAccountName,
      date: line.date,
      amount: line.amount,
      description: line.bankDescription,
      addedAt: line.addedAt,
    };
    const key = inboxIdentity(next);
    if (seen.has(key)) continue;
    seen.add(key);
    parked.push(next);
  }
  if (parked.length) await writeFeedInbox([...existing, ...parked]);
  await removeImportBatchLines(moving.map((line) => line.id));
  return moving.length;
}

function shouldPark(line: ImportBatchLine): boolean {
  const addedAt = String(line.addedAt || "");
  if (addedAt < PARK_AFTER || addedAt >= PARK_BEFORE) return false;
  const name = line.bankAccountName.trim().toLowerCase().replace(/\s+/g, " ");
  return (
    PARK_ACCOUNTS.has(line.bankAccountId) ||
    line.bankAccountId.startsWith("feed-") ||
    PARK_NAMES.has(name)
  );
}

/** Delivery id from the header wins when Redbark sends one. */
export async function receiveBankFeedDelivery(opts: {
  token: string;
  timestamp: string;
  signature: string;
  deliveryId: string;
  rawBody: string;
  nowMs?: number;
}): Promise<
  | {
      status: 200;
      added: number;
      skipped: number;
      archived: number;
      pending: number;
      duplicate: boolean;
      ignored: boolean;
    }
  | { status: 400 | 401 | 404 }
> {
  const config = await readBankFeedConfig();
  if (!isFeedToken(config.token) || config.token !== opts.token) {
    return { status: 404 };
  }
  const verified = verifyRedbarkSignature({
    secret: config.signingSecret,
    timestamp: opts.timestamp,
    signature: opts.signature,
    rawBody: opts.rawBody,
    nowMs: opts.nowMs,
  });
  if (!verified.ok) return { status: 401 };

  let payload: unknown;
  try {
    payload = JSON.parse(opts.rawBody || "null");
  } catch {
    return { status: 400 };
  }
  const parsed = redbarkFeedRows(payload);
  const id = String(opts.deliveryId || parsed.deliveryId || "").trim();
  if (id && config.seenDeliveryIds.includes(id)) {
    return {
      status: 200,
      added: 0,
      skipped: 0,
      archived: 0,
      pending: parsed.pending,
      duplicate: true,
      ignored: parsed.eventType !== "transactions.synced",
    };
  }
  if (parsed.eventType !== "transactions.synced") {
    await markDelivery(config, id);
    return {
      status: 200,
      added: 0,
      skipped: 0,
      archived: 0,
      pending: 0,
      duplicate: false,
      ignored: true,
    };
  }

  await parkLiveFeedLines();
  const stored = await appendFeedInbox(parsed.rows);
  await markDelivery(config, id);
  const added = stored.added;
  const skipped = stored.skipped;
  return {
    status: 200,
    added,
    skipped,
    archived: stored.archived,
    pending: parsed.pending,
    duplicate: false,
    ignored: false,
  };
}

async function markDelivery(config: BankFeedConfig, id: string) {
  if (id) {
    config.seenDeliveryIds = [...config.seenDeliveryIds, id].slice(
      -MAX_SEEN_DELIVERIES
    );
  }
  await writeBankFeedConfig(config);
}
