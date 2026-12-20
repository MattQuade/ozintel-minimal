import { promises as fs } from "fs";

const MONTHS = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
  jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
};

function pad(n) { return String(n).padStart(2, "0"); }
function expandYear(raw) {
  const n = Number(raw);
  if (!Number.isFinite(n)) return null;
  if (raw.length <= 2) return n >= 70 ? 1900 + n : 2000 + n;
  if (n < 1900 || n > 2100) return null;
  return n;
}
function ymd(year, month, day) {
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (dt.getUTCFullYear() !== year || dt.getUTCMonth() !== month - 1 || dt.getUTCDate() !== day) return null;
  return `${year}-${pad(month)}-${pad(day)}`;
}
function parseReceiptDay(raw) {
  const t = String(raw || "").trim().replace(/0CT/gi, "OCT").replace(/N0V/gi, "NOV").replace(/0EC/gi, "DEC");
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
function folderId(raw) {
  const day = parseReceiptDay(raw);
  if (!day) return null;
  if (day >= "2025-07-01" && day <= "2026-06-30") return "fy-2025-2026";
  if (day < "2026-07-01") return null;
  const year = Number(day.slice(0, 4));
  const month = Number(day.slice(5, 7));
  const fyStart = month >= 7 ? year : year - 1;
  const label = `${fyStart}-${fyStart + 1}`;
  if (month >= 7 && month <= 9) return `q1-${label}`;
  return `${label}-${pad(month)}`;
}
function staysLive(raw, today) {
  const day = parseReceiptDay(raw);
  if (!day || !folderId(raw)) return true;
  return day.slice(0, 7) === today.slice(0, 7);
}

const today = "2026-12-20";
const file = "/var/data/owners/mattquade2000@gmail.com/accounting/receipts/receipts.json";
const store = JSON.parse(await fs.readFile(file, "utf8"));
const receipts = Array.isArray(store.receipts) ? store.receipts : [];
const live = [];
const archived = [];
const unparsed = [];
for (const r of receipts) {
  const raw = r.docket?.date || "";
  const parsed = parseReceiptDay(raw);
  const row = {
    caption: r.caption || r.captionAlias || r.originalFilename || "",
    date: raw,
    parsed,
    folder: folderId(raw),
    live: staysLive(raw, today),
    uploadedAt: r.uploadedAt,
    ledgerNo: r.ledgerNo ?? null,
    summaryDates: (r.docket?.summaryFields || [])
      .filter((f) => /date/i.test(`${f.type || ""} ${f.label || ""}`))
      .map((f) => `${f.type || f.label}: ${f.value}`)
      .slice(0, 4),
  };
  if (row.live) live.push(row);
  else archived.push(row);
  if (raw && !parsed) unparsed.push(row);
}
const livePreDec = live.filter((r) => r.parsed && r.parsed < "2026-12-01");
const liveNoDate = live.filter((r) => !r.parsed);
const liveDec = live.filter((r) => r.parsed && r.parsed.startsWith("2026-12"));
console.log(JSON.stringify({
  total: receipts.length,
  live: live.length,
  archived: archived.length,
  liveDecemberCount: liveDec.length,
  liveNoReadableDate: liveNoDate.length,
  livePreDecember: livePreDec.length,
  unparsedDates: unparsed.length,
  folders: archived.reduce((acc, r) => {
    acc[r.folder] = (acc[r.folder] || 0) + 1;
    return acc;
  }, {}),
  liveNoDateSample: liveNoDate.slice(0, 80),
  livePreDec,
  unparsed,
  liveDecemberRows: liveDec.map((r) => ({ caption: r.caption, date: r.date, parsed: r.parsed })),
}, null, 2));
