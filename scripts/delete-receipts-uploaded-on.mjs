/**
 * One-shot: remove receipts whose snap time falls on one Sydney calendar day.
 * Keeps a JSON backup beside each receipts file. Does not touch other days.
 *
 *   node scripts/delete-receipts-uploaded-on.mjs --day 2026-12-20 --dry-run
 *   node scripts/delete-receipts-uploaded-on.mjs --day 2026-12-20 --delete
 */
import { promises as fs } from "fs";
import path from "path";

const MONTHS = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
  jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
};

function arg(name) {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : "";
}

const day = arg("--day");
const dryRun = process.argv.includes("--dry-run");
const doDelete = process.argv.includes("--delete");
const dataDir = process.env.OZINTEL_DATA_DIR?.trim() || "/var/data";

if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || dryRun === doDelete) {
  console.error("Use --day YYYY-MM-DD and exactly one of --dry-run or --delete");
  process.exit(1);
}

function sydneyDay(iso) {
  const t = Date.parse(iso || "");
  if (!Number.isFinite(t)) return "";
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Australia/Sydney",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(t));
}

function pad(n) {
  return String(n).padStart(2, "0");
}

function expandYear(raw) {
  const n = Number(raw);
  if (!Number.isFinite(n)) return null;
  if (raw.length <= 2) return n >= 70 ? 1900 + n : 2000 + n;
  if (n < 1900 || n > 2100) return null;
  return n;
}

function ymd(year, month, d) {
  if (month < 1 || month > 12 || d < 1 || d > 31) return null;
  const dt = new Date(Date.UTC(year, month - 1, d));
  if (dt.getUTCFullYear() !== year || dt.getUTCMonth() !== month - 1 || dt.getUTCDate() !== d) {
    return null;
  }
  return `${year}-${pad(month)}-${pad(d)}`;
}

function parseReceiptDay(raw) {
  const t = String(raw || "").trim();
  if (!t) return null;
  let m = t.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return ymd(Number(m[1]), Number(m[2]), Number(m[3]));
  m = t.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})\b/);
  if (m) {
    const year = expandYear(m[3]);
    if (year == null) return null;
    return ymd(year, Number(m[2]), Number(m[1]));
  }
  m = t.match(/^(\d{1,2})(?:st|nd|rd|th)?[\s-]+([A-Za-z]+)[\s,-]+(\d{2,4})\b/);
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

function sequenceKey(dayIso) {
  if (!dayIso) return null;
  if (dayIso >= "2025-07-01" && dayIso <= "2026-06-30") return "2025";
  if (dayIso < "2026-07-01") return null;
  const year = Number(dayIso.slice(0, 4));
  const month = Number(dayIso.slice(5, 7));
  return String(month >= 7 ? year : year - 1);
}

function snapMs(iso) {
  const n = Date.parse(iso || "");
  return Number.isFinite(n) ? n : 0;
}

function compareReceipts(a, b) {
  const dayA = parseReceiptDay(a.docket?.date);
  const dayB = parseReceiptDay(b.docket?.date);
  if (dayA && dayB && dayA !== dayB) return dayA < dayB ? -1 : 1;
  if (dayA && !dayB) return -1;
  if (!dayA && dayB) return 1;
  const snap = snapMs(a.uploadedAt) - snapMs(b.uploadedAt);
  if (snap !== 0) return snap;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

function renumber(receipts) {
  const sorted = [...receipts].sort(compareReceipts);
  const counters = new Map();
  return sorted.map((receipt) => {
    const key = sequenceKey(parseReceiptDay(receipt.docket?.date));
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

async function readJson(file, fallback) {
  try {
    return JSON.parse(await fs.readFile(file, "utf8"));
  } catch {
    return fallback;
  }
}

async function writeJson(file, value) {
  const tmp = `${file}.${process.pid}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(value, null, 2), "utf8");
  await fs.rename(tmp, file);
}

async function findReceiptStores(root) {
  const found = [];
  async function walk(dir, depth) {
    if (depth > 6) return;
    let entries = [];
    try {
      entries = await fs.readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name === "files" || entry.name === "node_modules") continue;
        await walk(full, depth + 1);
      } else if (entry.name === "receipts.json" && dir.endsWith(`${path.sep}receipts`)) {
        found.push(full);
      }
    }
  }
  await walk(root, 0);
  return found;
}

function ownerRootFromReceipts(receiptsFile) {
  // .../accounting/receipts/receipts.json → owner root, or data root for a legacy store
  return path.dirname(path.dirname(path.dirname(receiptsFile)));
}

const marker = path.join(dataDir, `.ozintel-deleted-receipts-uploaded-${day}`);
if (doDelete) {
  try {
    await fs.access(marker);
    console.log(JSON.stringify({ alreadyDone: true, day, marker }));
    process.exit(0);
  } catch {
    // first delete
  }
}

const stores = await findReceiptStores(dataDir);
const report = [];

for (const receiptsFile of stores) {
  const store = await readJson(receiptsFile, { receipts: [] });
  const receipts = Array.isArray(store.receipts) ? store.receipts : [];
  const matched = receipts.filter((row) => sydneyDay(row.uploadedAt) === day);
  const kept = receipts.filter((row) => sydneyDay(row.uploadedAt) !== day);
  const ownerRoot = ownerRootFromReceipts(receiptsFile);
  const owner = path.basename(ownerRoot);
  report.push({
    owner,
    receiptsFile,
    total: receipts.length,
    matched: matched.map((row) => ({
      id: row.id,
      uploadedAt: row.uploadedAt,
      sydneyDay: sydneyDay(row.uploadedAt),
      caption: row.caption || row.captionAlias || row.originalFilename || "",
      amount: row.captionAmount ?? row.docket?.total ?? null,
      receiptDate: row.docket?.date || "",
      ledgerNo: row.ledgerNo ?? null,
    })),
    kept: kept.length,
  });

  if (!doDelete || matched.length === 0) continue;

  const backup = `${receiptsFile}.bak-uploaded-${day}`;
  await fs.copyFile(receiptsFile, backup);
  await writeJson(receiptsFile, { receipts: renumber(kept) });

  const filesDir = path.join(path.dirname(receiptsFile), "files");
  for (const row of matched) {
    if (!row.storedFileName) continue;
    await fs.unlink(path.join(filesDir, row.storedFileName)).catch(() => undefined);
  }

  const drop = new Set(matched.map((row) => row.id));
  const ledgerFile = path.join(ownerRoot, "accounting", "ledger.json");
  const ledger = await readJson(ledgerFile, null);
  if (Array.isArray(ledger)) {
    let changed = false;
    const next = ledger.map((entry) => {
      const ids = Array.isArray(entry?.receiptIds) ? entry.receiptIds : [];
      const keptIds = ids.filter((id) => !drop.has(id));
      if (keptIds.length === ids.length) return entry;
      changed = true;
      const copy = { ...entry };
      if (keptIds.length) copy.receiptIds = keptIds;
      else delete copy.receiptIds;
      return copy;
    });
    if (changed) await writeJson(ledgerFile, next);
  } else if (ledger && Array.isArray(ledger.entries)) {
    let changed = false;
    ledger.entries = ledger.entries.map((entry) => {
      const ids = Array.isArray(entry?.receiptIds) ? entry.receiptIds : [];
      const keptIds = ids.filter((id) => !drop.has(id));
      if (keptIds.length === ids.length) return entry;
      changed = true;
      const copy = { ...entry };
      if (keptIds.length) copy.receiptIds = keptIds;
      else delete copy.receiptIds;
      return copy;
    });
    if (changed) await writeJson(ledgerFile, ledger);
  }

  const cashOutFile = path.join(ownerRoot, "cashbook-sandbox", "cash-out.json");
  const cashOut = await readJson(cashOutFile, null);
  if (cashOut && Array.isArray(cashOut.entries)) {
    const next = cashOut.entries.filter((row) => !drop.has(row.receiptId));
    if (next.length !== cashOut.entries.length) {
      await writeJson(cashOutFile, { ...cashOut, entries: next });
    }
  }
}

if (doDelete) {
  await fs.writeFile(
    marker,
    JSON.stringify({ day, deletedAt: new Date().toISOString(), report }, null, 2),
    "utf8"
  );
}

console.log(JSON.stringify({ dryRun, day, stores: report.length, report }, null, 2));
