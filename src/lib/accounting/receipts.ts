import { promises as fs } from "fs";
import path from "path";
import crypto from "crypto";
import {
  getReceiptFilesDir,
  getReceiptsDir,
  getReceiptsMetaFilePath,
} from "@/lib/dataPaths";
import {
  readLedger,
  updateLedgerEntry,
  type LedgerEntry,
} from "@/lib/accounting/store";
import { parseReceiptCaption } from "@/lib/accounting/receiptCaption";
import {
  ledgerNumbersCurrent,
  formatReceiptDay,
  parseReceiptAmount,
  parseReceiptDay,
  receiptTotalAmount,
  withLedgerNumbers,
} from "@/lib/accounting/receiptOrder";
import {
  removeSandboxCashOut,
  upsertSandboxCashOut,
} from "@/lib/cashbookSandbox/cashOut";
import { sydneyTodayIso } from "@/lib/cashbookSandbox/sydneyDate";
import {
  docketHasDetail,
  emptyReceiptDocket,
  normalizeReceiptDocket,
  publicReceiptDocket,
  type ReceiptDocket,
} from "@/lib/accounting/receiptDocket";

export type ReceiptMeta = {
  id: string;
  originalFilename: string;
  mimeType: string;
  storedFileName: string;
  uploadedAt: string;
  sizeBytes: number;
  ledgerEntryIds: string[];
  /** Typed caption from in-app capture, e.g. ww 79.13 */
  caption?: string;
  captionAlias?: string;
  captionAmount?: number;
  /** Client id so a retried POST does not create a second receipt. */
  clientUploadId?: string;
  /**
   * 1..n by the date read off the receipt, inside one Australian financial-year
   * quarter. Restarts on 1 July, 1 October, 1 January and 1 April.
   * The same date keeps snap order.
   */
  ledgerNo?: number;
  /**
   * Hubdoc-style Textract breakdown kept with the photo in OzIntel books
   * (vendor, date, GST, line items, payment — not a Xero push).
   */
  docket?: ReceiptDocket;
};

type ReceiptStore = {
  receipts: ReceiptMeta[];
};

const ALLOWED_MIME = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
  "application/pdf",
]);

const EXT_BY_MIME: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/jpg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/heic": ".heic",
  "image/heif": ".heif",
  "application/pdf": ".pdf",
};

export function isAllowedReceiptMime(mimeType: string): boolean {
  const mime = (mimeType || "").toLowerCase().trim();
  if (ALLOWED_MIME.has(mime)) return true;
  if (mime.startsWith("image/")) return true;
  return false;
}

function normalizeMime(mimeType: string, filename: string): string {
  const mime = (mimeType || "").toLowerCase().trim();
  if (mime && mime !== "application/octet-stream") return mime;
  const lower = filename.toLowerCase();
  if (lower.endsWith(".pdf")) return "application/pdf";
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".heic")) return "image/heic";
  if (lower.endsWith(".heif")) return "image/heif";
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  return mime || "application/octet-stream";
}

function extensionFor(mimeType: string, filename: string): string {
  const fromMime = EXT_BY_MIME[mimeType];
  if (fromMime) return fromMime;
  const ext = path.extname(filename || "").toLowerCase();
  if (ext && ext.length <= 8) return ext;
  if (mimeType.startsWith("image/")) return ".jpg";
  return ".bin";
}

async function ensureStore() {
  await fs.mkdir(getReceiptsDir(), { recursive: true });
  await fs.mkdir(getReceiptFilesDir(), { recursive: true });
  try {
    await fs.access(getReceiptsMetaFilePath());
  } catch {
    const initial: ReceiptStore = { receipts: [] };
    await fs.writeFile(
      getReceiptsMetaFilePath(),
      JSON.stringify(initial, null, 2),
      "utf8"
    );
  }
}

async function loadStore(): Promise<ReceiptStore> {
  await ensureStore();
  const raw = await fs.readFile(getReceiptsMetaFilePath(), "utf8");
  try {
    const parsed = JSON.parse(raw || '{"receipts":[]}');
    return {
      receipts: Array.isArray(parsed.receipts) ? parsed.receipts : [],
    };
  } catch {
    return { receipts: [] };
  }
}

async function loadNumberedStore(): Promise<ReceiptStore> {
  const store = await loadStore();
  if (ledgerNumbersCurrent(store.receipts)) return store;
  store.receipts = withLedgerNumbers(store.receipts);
  await saveStore(store);
  return store;
}

function snapDay(iso: string): string {
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return sydneyTodayIso();
  return sydneyTodayIso(d);
}

/** Copy the receipt total into the sandbox cash-out list. Idempotent per receipt. */
async function syncSandboxCashOut(meta: ReceiptMeta): Promise<void> {
  const amount = receiptTotalAmount(meta);
  if (amount == null) {
    await removeSandboxCashOut(meta.id);
    return;
  }
  const date = parseReceiptDay(meta.docket?.date) || snapDay(meta.uploadedAt);
  await upsertSandboxCashOut({
    receiptId: meta.id,
    date,
    amount,
    snappedAt: meta.uploadedAt,
  });
}

async function saveStore(store: ReceiptStore) {
  await ensureStore();
  const target = getReceiptsMetaFilePath();
  const tmp = `${target}.${process.pid}.${Date.now()}.tmp`;
  const payload = JSON.stringify(store, null, 2);
  await fs.writeFile(tmp, payload, "utf8");
  try {
    await fs.rename(tmp, target);
  } catch {
    await fs.copyFile(tmp, target);
    await fs.unlink(tmp).catch(() => undefined);
  }
}

export function receiptPublicUrl(id: string): string {
  return `/api/ledger/receipts/${encodeURIComponent(id)}`;
}

const inflightByUploadId = new Map<string, Promise<ReceiptMeta>>();

export async function createReceipt(args: {
  buffer: Buffer;
  mimeType: string;
  originalFilename: string;
  ledgerEntryIds?: string[];
  caption?: string;
  clientUploadId?: string;
  docket?: unknown;
}): Promise<ReceiptMeta> {
  const clientUploadId = String(args.clientUploadId || "").trim();
  if (clientUploadId) {
    const existing = await findReceiptByClientUploadId(clientUploadId);
    if (existing) {
      await syncSandboxCashOut(existing);
      return existing;
    }
    const pending = inflightByUploadId.get(clientUploadId);
    if (pending) return pending;
    const created = (async () => {
      const again = await findReceiptByClientUploadId(clientUploadId);
      if (again) return again;
      return createReceiptOnce({ ...args, clientUploadId });
    })();
    inflightByUploadId.set(clientUploadId, created);
    try {
      return await created;
    } finally {
      inflightByUploadId.delete(clientUploadId);
    }
  }
  return createReceiptOnce(args);
}

async function findReceiptByClientUploadId(
  clientUploadId: string
): Promise<ReceiptMeta | null> {
  const store = await loadStore();
  return (
    store.receipts.find((r) => r.clientUploadId === clientUploadId) || null
  );
}

async function createReceiptOnce(args: {
  buffer: Buffer;
  mimeType: string;
  originalFilename: string;
  ledgerEntryIds?: string[];
  caption?: string;
  clientUploadId?: string;
  docket?: unknown;
}): Promise<ReceiptMeta> {
  const originalFilename = String(args.originalFilename || "receipt").trim() || "receipt";
  const mimeType = normalizeMime(args.mimeType, originalFilename);
  if (!isAllowedReceiptMime(mimeType)) {
    throw new Error("Unsupported file type. Use JPEG, PNG, WebP, HEIC, or PDF.");
  }
  if (!args.buffer?.length) {
    throw new Error("Empty file");
  }
  // Soft cap ~18MB (client compresses phone photos; PDFs stay as-is)
  if (args.buffer.length > 18 * 1024 * 1024) {
    throw new Error("File too large (max 18MB)");
  }

  const parsedCaption = parseReceiptCaption(String(args.caption || ""));
  const caption = String(args.caption || "").trim();
  if (caption && !parsedCaption) {
    throw new Error('Caption must look like "ww 79.13" (merchant + amount).');
  }

  let docket = normalizeReceiptDocket(args.docket);
  // If capture didn't send a breakdown, read the image once with Textract.
  if (
    !docketHasDetail(docket) &&
    mimeType.startsWith("image/")
  ) {
    try {
      const { textractConfigured, recognizeReceiptTextract } = await import(
        "@/lib/accounting/ocrTextract"
      );
      if (textractConfigured()) {
        const read = await recognizeReceiptTextract(args.buffer);
        if (docketHasDetail(read.docket)) docket = read.docket;
      }
    } catch (err) {
      console.warn("[receipts] docket extract on upload failed", err);
    }
  }

  const store = await loadStore();
  const id = crypto.randomUUID();
  const ext = extensionFor(mimeType, originalFilename);
  const storedFileName = `${id}${ext}`;
  const filePath = path.join(getReceiptFilesDir(), storedFileName);
  await fs.writeFile(filePath, args.buffer);

  const ledgerEntryIds = (args.ledgerEntryIds || [])
    .map((x) => String(x || "").trim())
    .filter(Boolean);

  const meta: ReceiptMeta = {
    id,
    originalFilename,
    mimeType,
    storedFileName,
    uploadedAt: new Date().toISOString(),
    sizeBytes: args.buffer.length,
    ledgerEntryIds,
    ...(args.clientUploadId ? { clientUploadId: args.clientUploadId } : {}),
    ...(parsedCaption
      ? {
          caption: parsedCaption.display,
          captionAlias: parsedCaption.alias,
          captionAmount: parsedCaption.amount,
        }
      : {}),
    ...(docketHasDetail(docket) ? { docket: docket! } : {}),
  };

  store.receipts.push(meta);
  store.receipts = withLedgerNumbers(store.receipts);
  await saveStore(store);
  const saved = store.receipts.find((row) => row.id === id) || meta;
  await syncSandboxCashOut(saved);

  for (const entryId of ledgerEntryIds) {
    await addReceiptIdToLedgerEntry(id, entryId);
    await enrichLedgerEntryFromDocket(entryId, saved.docket);
  }

  return saved;
}

/**
 * When a docket is linked onto a bank line, stamp Hubdoc-like GST / supplier
 * detail onto the ledger entry without changing the bank amount.
 */
export async function enrichLedgerEntryFromDocket(
  ledgerEntryId: string,
  docket: ReceiptDocket | null | undefined
): Promise<void> {
  if (!docketHasDetail(docket) || !docket) return;
  const entryId = String(ledgerEntryId || "").trim();
  if (!entryId) return;

  const ledger = await readLedger();
  const entry = ledger.find((e) => e.id === entryId);
  if (!entry) return;

  const patch: Partial<LedgerEntry> & { id: string } = { id: entryId };
  let changed = false;

  if (
    docket.tax != null &&
    docket.tax > 0 &&
    (entry.gstAmount == null || !Number.isFinite(Number(entry.gstAmount)))
  ) {
    patch.gstAmount = docket.tax;
    patch.hasGST = true;
    patch.noGST = false;
    if (!entry.taxCode || entry.taxCode === "N-T") patch.taxCode = "GST";
    patch.amountIncludesGst = true;
    changed = true;
  }

  const desc = String(entry.description || "").trim();
  if (
    docket.vendor &&
    (!desc ||
      /^(purchase|payment|withdrawal|eftpos|pos\b)/i.test(desc) ||
      desc.length < 4)
  ) {
    patch.description = docket.invoiceReceiptId
      ? `${docket.vendor} #${docket.invoiceReceiptId}`
      : docket.vendor;
    changed = true;
  }

  if (changed) await updateLedgerEntry(patch);
}

export { publicReceiptDocket, docketHasDetail };

/** Update receipt metadata so it knows about a ledger entry (does not touch ledger.json). */
export async function registerLedgerEntryOnReceipts(
  receiptIds: string[],
  ledgerEntryId: string
) {
  const entryId = String(ledgerEntryId || "").trim();
  const ids = (receiptIds || []).map((x) => String(x || "").trim()).filter(Boolean);
  if (!entryId || ids.length === 0) return;

  const store = await loadStore();
  let changed = false;
  for (const receiptId of ids) {
    const idx = store.receipts.findIndex((r) => r.id === receiptId);
    if (idx < 0) continue;
    if (store.receipts[idx].ledgerEntryIds.includes(entryId)) continue;
    store.receipts[idx] = {
      ...store.receipts[idx],
      ledgerEntryIds: [...store.receipts[idx].ledgerEntryIds, entryId],
    };
    changed = true;
  }
  if (changed) await saveStore(store);
}

async function addReceiptIdToLedgerEntry(receiptId: string, ledgerEntryId: string) {
  const ledger = await readLedger();
  const entry = ledger.find((e) => e.id === ledgerEntryId);
  if (!entry) return;
  const existing = Array.isArray(entry.receiptIds) ? entry.receiptIds : [];
  if (existing.includes(receiptId)) return;
  await updateLedgerEntry({
    id: ledgerEntryId,
    receiptIds: [...existing, receiptId],
  });
}

/** Save a date the docket reader missed, then number and file the receipt again. */
export async function updateReceiptDate(
  id: string,
  rawDate: string
): Promise<ReceiptMeta> {
  const formatted = formatReceiptDay(rawDate);
  if (!formatted) {
    throw new Error("Enter the receipt date as day/month/year, e.g. 15/08/2026.");
  }
  const store = await loadStore();
  const idx = store.receipts.findIndex((r) => r.id === id);
  if (idx < 0) throw new Error("Receipt not found");
  const prev = store.receipts[idx];
  const docket = prev.docket
    ? { ...prev.docket, date: formatted }
    : { ...emptyReceiptDocket("manual"), date: formatted };
  store.receipts[idx] = { ...prev, docket };
  store.receipts = withLedgerNumbers(store.receipts);
  await saveStore(store);
  const saved = store.receipts.find((r) => r.id === id);
  if (!saved) throw new Error("Receipt not found");
  await syncSandboxCashOut(saved);
  return saved;
}

/** Correct the receipt amount on the live list or in an archive folder. */
export async function updateReceiptAmount(
  id: string,
  rawAmount: string
): Promise<ReceiptMeta> {
  const amount = parseReceiptAmount(rawAmount);
  if (amount == null) {
    throw new Error("Enter the receipt amount, e.g. 79.13.");
  }
  const store = await loadStore();
  const idx = store.receipts.findIndex((r) => r.id === id);
  if (idx < 0) throw new Error("Receipt not found");
  const prev = store.receipts[idx];
  const previousTotal = receiptTotalAmount(prev);
  const alias = String(prev.captionAlias || "").trim();
  const docket = prev.docket
    ? {
        ...prev.docket,
        total: amount,
        amountPaid:
          prev.docket.amountPaid == null ||
          prev.docket.amountPaid === previousTotal ||
          prev.docket.amountPaid === prev.docket.total
            ? amount
            : prev.docket.amountPaid,
      }
    : { ...emptyReceiptDocket("manual"), total: amount, amountPaid: amount };
  store.receipts[idx] = {
    ...prev,
    captionAmount: amount,
    ...(alias
      ? { caption: `${alias} ${amount.toFixed(2)}` }
      : prev.caption
        ? { caption: prev.caption }
        : {}),
    docket,
  };
  await saveStore(store);
  const saved = store.receipts[idx];
  await syncSandboxCashOut(saved);
  return saved;
}

export async function getReceiptMeta(id: string): Promise<ReceiptMeta | null> {
  const store = await loadStore();
  return store.receipts.find((r) => r.id === id) || null;
}

export async function getReceiptFile(id: string): Promise<{
  meta: ReceiptMeta;
  filePath: string;
}> {
  const meta = await getReceiptMeta(id);
  if (!meta) throw new Error("Receipt not found");
  const filePath = path.join(getReceiptFilesDir(), meta.storedFileName);
  await fs.access(filePath);
  return { meta, filePath };
}

/**
 * Replace the binary file for an existing receipt (e.g. after re-crop).
 * Keeps the same id, caption, and ledger links.
 */
export async function replaceReceiptFile(args: {
  id: string;
  buffer: Buffer;
  mimeType: string;
  originalFilename?: string;
}): Promise<ReceiptMeta> {
  const store = await loadStore();
  const idx = store.receipts.findIndex((r) => r.id === args.id);
  if (idx < 0) throw new Error("Receipt not found");

  const originalFilename =
    String(args.originalFilename || store.receipts[idx].originalFilename || "receipt")
      .trim() || "receipt";
  const mimeType = normalizeMime(args.mimeType, originalFilename);
  if (!isAllowedReceiptMime(mimeType)) {
    throw new Error("Unsupported file type. Use JPEG, PNG, WebP, HEIC, or PDF.");
  }
  if (!args.buffer?.length) throw new Error("Empty file");
  if (args.buffer.length > 18 * 1024 * 1024) {
    throw new Error("File too large (max 18MB)");
  }

  const prev = store.receipts[idx];
  const oldPath = path.join(getReceiptFilesDir(), prev.storedFileName);
  const ext = extensionFor(mimeType, originalFilename);
  const storedFileName = `${prev.id}${ext}`;
  const newPath = path.join(getReceiptFilesDir(), storedFileName);

  await fs.mkdir(getReceiptFilesDir(), { recursive: true });
  await fs.writeFile(newPath, args.buffer);
  if (oldPath !== newPath) {
    await fs.unlink(oldPath).catch(() => undefined);
  }

  const meta: ReceiptMeta = {
    ...prev,
    originalFilename,
    mimeType,
    storedFileName,
    sizeBytes: args.buffer.length,
    // Keep uploadedAt as original capture time; bump not needed for crop.
  };
  store.receipts[idx] = meta;
  await saveStore(store);
  return meta;
}

export async function listReceiptsByLedgerEntry(
  ledgerEntryId: string
): Promise<ReceiptMeta[]> {
  const id = String(ledgerEntryId || "").trim();
  if (!id) return [];
  const store = await loadStore();
  return store.receipts.filter((r) => r.ledgerEntryIds.includes(id));
}

/** Date order from the receipt. Number 1 restarts each Australian financial-year quarter. */
export async function listAllReceipts(): Promise<ReceiptMeta[]> {
  await releaseReceiptsLinkedOnlyToMissingEntries();
  const store = await loadNumberedStore();
  return store.receipts;
}

/**
 * Drop ledger ids from receipts. Used when those journal lines are deleted
 * so the photos return to the inbox and can match a re-uploaded CSV.
 */
export async function releaseReceiptsFromLedgerEntries(
  entryIds: string[]
): Promise<number> {
  const drop = new Set(
    entryIds.map((id) => String(id || "").trim()).filter(Boolean)
  );
  if (drop.size === 0) return 0;
  const store = await loadStore();
  let released = 0;
  for (let i = 0; i < store.receipts.length; i++) {
    const linked = store.receipts[i].ledgerEntryIds || [];
    const next = linked.filter((id) => !drop.has(id));
    if (next.length === linked.length) continue;
    store.receipts[i] = { ...store.receipts[i], ledgerEntryIds: next };
    released += 1;
  }
  if (released > 0) await saveStore(store);
  return released;
}

/** Receipts that only point at deleted journal lines go back to the inbox. */
export async function releaseReceiptsLinkedOnlyToMissingEntries(): Promise<number> {
  const ledger = await readLedger();
  const live = new Set(ledger.map((entry) => entry.id));
  const store = await loadStore();
  const orphanIds = store.receipts.flatMap((receipt) =>
    (receipt.ledgerEntryIds || []).filter((id) => !live.has(id))
  );
  return releaseReceiptsFromLedgerEntries(orphanIds);
}

/** In-app photos waiting for a bank CSV line (captioned, not yet linked). */
export async function listUnmatchedCaptionedReceipts(): Promise<ReceiptMeta[]> {
  await releaseReceiptsLinkedOnlyToMissingEntries();
  const store = await loadStore();
  return store.receipts.filter((r) => {
    const linked = Array.isArray(r.ledgerEntryIds) ? r.ledgerEntryIds : [];
    if (linked.length > 0) return false;
    if (r.captionAlias && Number(r.captionAmount) > 0) return true;
    if (parseReceiptCaption(String(r.caption || ""))) return true;
    const vendor = String(r.docket?.vendor || "").trim();
    const docketAmount = Number(r.docket?.amountPaid ?? r.docket?.total);
    return Boolean(vendor) && Number.isFinite(docketAmount) && docketAmount > 0;
  });
}

export async function listInboxReceipts(): Promise<ReceiptMeta[]> {
  await releaseReceiptsLinkedOnlyToMissingEntries();
  const store = await loadNumberedStore();
  return store.receipts.filter((r) => {
    const linked = Array.isArray(r.ledgerEntryIds) ? r.ledgerEntryIds : [];
    return linked.length === 0;
  });
}

export async function attachReceiptToEntry(
  receiptId: string,
  ledgerEntryId: string
): Promise<ReceiptMeta> {
  await registerLedgerEntryOnReceipts([receiptId], ledgerEntryId);
  await addReceiptIdToLedgerEntry(receiptId, ledgerEntryId);
  const meta = await getReceiptMeta(receiptId);
  if (!meta) throw new Error("Receipt not found");
  await enrichLedgerEntryFromDocket(ledgerEntryId, meta.docket);
  return meta;
}

export async function deleteReceipt(id: string): Promise<boolean> {
  const store = await loadStore();
  const idx = store.receipts.findIndex((r) => r.id === id);
  if (idx < 0) return false;
  const meta = store.receipts[idx];
  store.receipts.splice(idx, 1);
  store.receipts = withLedgerNumbers(store.receipts);
  await saveStore(store);
  await removeSandboxCashOut(id);

  const filePath = path.join(getReceiptFilesDir(), meta.storedFileName);
  await fs.unlink(filePath).catch(() => undefined);

  // Strip id from linked ledger entries (one pass)
  const ledger = await readLedger();
  for (const entry of ledger) {
    const ids = Array.isArray(entry.receiptIds) ? entry.receiptIds : [];
    if (!ids.includes(id)) continue;
    await updateLedgerEntry({
      id: entry.id,
      receiptIds: ids.filter((x) => x !== id),
    });
  }

  return true;
}

export function receiptIdsOf(entry: Pick<LedgerEntry, "receiptIds"> | null | undefined): string[] {
  return Array.isArray(entry?.receiptIds)
    ? entry!.receiptIds!.filter((x) => typeof x === "string" && x.trim())
    : [];
}
