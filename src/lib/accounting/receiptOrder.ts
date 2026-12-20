/**
 * Receipt ledger order is the date read off the receipt, oldest first.
 * The day the photo was snapped is not the order.
 * The same receipt date keeps the order snapped. The clock time is not read.
 * FY 2025-2026 is numbered from 1. FY 2026-2027 starts again at 1 on 1 July
 * and keeps counting through 30 June. October follows the last September number.
 * A receipt with no readable date is stored after the dated ones, in snap order,
 * and is not numbered until a date is added.
 */
import { sydneyTodayIso } from "@/lib/cashbookSandbox/sydneyDate";

const MONTHS: Record<string, number> = {
  jan: 1,
  feb: 2,
  mar: 3,
  apr: 4,
  may: 5,
  jun: 6,
  jul: 7,
  aug: 8,
  sep: 9,
  oct: 10,
  nov: 11,
  dec: 12,
};

export type DatedReceipt = {
  id: string;
  uploadedAt: string;
  ledgerNo?: number;
  docket?: { date?: string } | null;
};

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

function expandYear(raw: string): number | null {
  const n = Number(raw);
  if (!Number.isFinite(n)) return null;
  if (raw.length <= 2) return n >= 70 ? 1900 + n : 2000 + n;
  if (n < 1900 || n > 2100) return null;
  return n;
}

function ymd(year: number, month: number, day: number): string | null {
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month - 1 ||
    dt.getUTCDate() !== day
  ) {
    return null;
  }
  return `${year}-${pad(month)}-${pad(day)}`;
}

/** Textract sometimes reads OCT as 0CT. Keep the printed day and year. */
function normalizeReceiptDateText(raw: string): string {
  return raw
    .replace(/0CT/gi, "OCT")
    .replace(/N0V/gi, "NOV")
    .replace(/0EC/gi, "DEC");
}

/** Textract date text → YYYY-MM-DD. Day-first for slash dates (10/11/26). */
export function parseReceiptDay(raw: string | null | undefined): string | null {
  const t = normalizeReceiptDateText(String(raw || "").trim());
  if (!t) return null;

  let m = t.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return ymd(Number(m[1]), Number(m[2]), Number(m[3]));

  m = t.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})\b/);
  if (m) {
    const year = expandYear(m[3]);
    if (year == null) return null;
    return ymd(year, Number(m[2]), Number(m[1]));
  }

  m = t.match(/^(\d{1,2})[\/.-](\d{1,2})\s+(\d{2,4})\b/);
  if (m) {
    const year = expandYear(m[3]);
    if (year == null) return null;
    return ymd(year, Number(m[2]), Number(m[1]));
  }

  m = t.match(/^(\d{1,2})(?:st|nd|rd|th)?[\s-]*([A-Za-z]{3,9})[\s,-]*(\d{2,4})\b/);
  if (m) {
    const month = MONTHS[m[2].slice(0, 3).toLowerCase()];
    const year = expandYear(m[3]);
    if (!month || year == null) return null;
    return ymd(year, month, Number(m[1]));
  }

  m = t.match(/^([A-Za-z]+)\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{2,4})\b/);
  if (m) {
    const month = MONTHS[m[1].slice(0, 3).toLowerCase()];
    const year = expandYear(m[3]);
    if (!month || year == null) return null;
    return ymd(year, month, Number(m[2]));
  }

  return null;
}

/** Store a typed or read date as DD/MM/YYYY when it can be read. */
export function formatReceiptDay(raw: string | null | undefined): string | null {
  const day = parseReceiptDay(raw);
  if (!day) return null;
  return `${day.slice(8, 10)}/${day.slice(5, 7)}/${day.slice(0, 4)}`;
}

function snapMs(iso: string): number {
  const n = Date.parse(iso || "");
  return Number.isFinite(n) ? n : 0;
}

/** Sydney calendar day of the snap. Null when uploadedAt is not a time. */
export function snapSydneyDay(iso: string | null | undefined): string | null {
  const n = Date.parse(iso || "");
  if (!Number.isFinite(n)) return null;
  const day = sydneyTodayIso(new Date(n));
  return /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : null;
}

const MONTH_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

export type ReceiptArchiveFolder = {
  id: string;
  title: string;
  detail: string;
};

function fyLabel(fyStart: number): string {
  return `${fyStart}-${fyStart + 1}`;
}

/** Folder for a receipt date. Null when the date cannot be read or is before FY 2025-2026. */
export function receiptArchiveFolderId(
  rawDate: string | null | undefined
): string | null {
  const day = parseReceiptDay(rawDate);
  if (!day) return null;
  if (day >= "2025-07-01" && day <= "2026-06-30") return "fy-2025-2026";
  if (day < "2026-07-01") return null;
  const year = Number(day.slice(0, 4));
  const month = Number(day.slice(5, 7));
  const fyStart = month >= 7 ? year : year - 1;
  const label = fyLabel(fyStart);
  if (month >= 7 && month <= 9) return `q1-${label}`;
  return `${label}-${pad(month)}`;
}

export function receiptArchiveFolderTitle(id: string): string {
  if (id === "fy-2025-2026") return "FY 2025-2026";
  if (id.startsWith("q1-")) return `1st Qrtr ${id.slice(3)}`;
  const match = id.match(/^(\d{4}-\d{4})-(\d{2})$/);
  if (!match) return id;
  const month = Number(match[2]);
  const quarter = month >= 10 ? "2nd" : month <= 3 ? "3rd" : "4th";
  return `${quarter} Qrtr ${MONTH_SHORT[month - 1]} ${match[1]}`;
}

export function receiptArchiveFolderDetail(id: string): string {
  if (id === "fy-2025-2026") return "1 July 2025 – 30 June 2026";
  if (id.startsWith("q1-")) return "1 July – 30 September";
  const match = id.match(/^(\d{4}-\d{4})-(\d{2})$/);
  if (!match) return "";
  const month = Number(match[2]);
  const year = month >= 7 ? Number(match[1].slice(0, 4)) : Number(match[1].slice(5));
  return `Receipts dated in ${MONTH_SHORT[month - 1]} ${year}`;
}

/** Folders shown on Receipts: last financial year, this year's first quarter, then each month from October. */
export function receiptArchiveFolders(
  receiptDates: Array<string | null | undefined>,
  todayIso: string
): ReceiptArchiveFolder[] {
  const ids: string[] = ["fy-2025-2026", "q1-2026-2027"];
  const today = /^\d{4}-\d{2}-\d{2}$/.test(todayIso) ? todayIso : "2026-12-20";
  let year = 2026;
  let month = 10;
  const endYear = Number(today.slice(0, 4));
  const endMonth = Number(today.slice(5, 7));
  while (year < endYear || (year === endYear && month < endMonth)) {
    if (!(month >= 7 && month <= 9)) {
      const fyStart = month >= 7 ? year : year - 1;
      if (fyStart >= 2026) ids.push(`${fyLabel(fyStart)}-${pad(month)}`);
    }
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }
  for (const raw of receiptDates) {
    if (receiptStaysLive(raw, today)) continue;
    const id = receiptArchiveFolderId(raw);
    if (id && !ids.includes(id)) ids.push(id);
  }
  return ids.map((id) => ({
    id,
    title: receiptArchiveFolderTitle(id),
    detail: receiptArchiveFolderDetail(id),
  }));
}

/**
 * Live Receipts keeps a receipt with no usable date, and every receipt
 * dated in the current Sydney month. Earlier months sit in their folders.
 */
export function receiptStaysLive(
  rawDate: string | null | undefined,
  todayIso: string
): boolean {
  const day = parseReceiptDay(rawDate);
  if (!day || !receiptArchiveFolderId(rawDate)) return true;
  const today = /^\d{4}-\d{2}-\d{2}$/.test(todayIso) ? todayIso : "";
  if (!today) return true;
  return day.slice(0, 7) === today.slice(0, 7);
}

function ledgerSequenceKey(day: string | null): string | null {
  if (!day) return null;
  if (day >= "2025-07-01" && day <= "2026-06-30") return "2025";
  if (day < "2026-07-01") return null;
  const year = Number(day.slice(0, 4));
  const month = Number(day.slice(5, 7));
  return String(month >= 7 ? year : year - 1);
}

/**
 * Start of the Australian financial-year quarter containing this day.
 * Quarters open on 1 July, 1 October, 1 January and 1 April.
 */
export function auFyQuarterStart(isoDay: string): string | null {
  const m = String(isoDay || "")
    .trim()
    .match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  if (month >= 7 && month <= 9) return `${year}-07-01`;
  if (month >= 10 && month <= 12) return `${year}-10-01`;
  if (month >= 1 && month <= 3) return `${year}-01-01`;
  if (month >= 4 && month <= 6) return `${year}-04-01`;
  return null;
}

/**
 * Oldest receipt date first. Snap day is not a sort key.
 * The same date, and receipts with no date, keep snap order.
 */
export function compareReceiptChronology(a: DatedReceipt, b: DatedReceipt): number {
  const dayA = parseReceiptDay(a.docket?.date);
  const dayB = parseReceiptDay(b.docket?.date);
  if (dayA && dayB && dayA !== dayB) return dayA < dayB ? -1 : 1;
  if (dayA && !dayB) return -1;
  if (!dayA && dayB) return 1;
  const snap = snapMs(a.uploadedAt) - snapMs(b.uploadedAt);
  if (snap !== 0) return snap;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

export function withLedgerNumbers<T extends DatedReceipt>(receipts: T[]): T[] {
  const sorted = [...receipts].sort(compareReceiptChronology);
  const counters = new Map<string, number>();
  return sorted.map((receipt) => {
    const key = ledgerSequenceKey(parseReceiptDay(receipt.docket?.date));
    if (!key) {
      const next = { ...receipt };
      delete next.ledgerNo;
      return next;
    }
    const n = (counters.get(key) || 0) + 1;
    counters.set(key, n);
    return { ...receipt, ledgerNo: n };
  });
}

/** Typed receipt amount, e.g. 79.13 or $79.13. */
export function parseReceiptAmount(raw: string | null | undefined): number | null {
  const t = String(raw || "")
    .trim()
    .replace(/^\$/, "")
    .replace(/,/g, "");
  if (!/^\d{1,7}(?:\.\d{1,2})?$/.test(t)) return null;
  const n = Number(t);
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.round(n * 100) / 100;
}

/** Full receipt total. GST is left in, whether or not the docket split it out. */
export function receiptTotalAmount(meta: {
  captionAmount?: number;
  docket?: { total?: number | null; amountPaid?: number | null } | null;
}): number | null {
  const candidates = [
    meta.captionAmount,
    meta.docket?.total,
    meta.docket?.amountPaid,
  ];
  for (const raw of candidates) {
    const n = Number(raw);
    if (Number.isFinite(n) && n > 0) return Math.round(n * 100) / 100;
  }
  return null;
}

export function ledgerNumbersCurrent(receipts: DatedReceipt[]): boolean {
  const ordered = withLedgerNumbers(receipts);
  if (ordered.length !== receipts.length) return false;
  for (let i = 0; i < ordered.length; i++) {
    if (receipts[i]?.id !== ordered[i].id) return false;
    if (receipts[i]?.ledgerNo !== ordered[i].ledgerNo) return false;
  }
  return true;
}
