import { promises as fs } from "fs";
import path from "path";

const DATA = "/var/data";
const MATT = "mattquade2000@gmail.com";
const JOHN = "pato50@ozintel.com.au";

async function readJson(file, fallback) {
  try {
    return JSON.parse(await fs.readFile(file, "utf8"));
  } catch {
    return fallback;
  }
}

function countRows(value) {
  if (Array.isArray(value)) return value.length;
  if (!value || typeof value !== "object") return 0;
  for (const key of ["receipts", "entries", "rules", "assets", "invoices", "employees", "customers", "accounts"]) {
    if (Array.isArray(value[key])) return value[key].length;
  }
  return Object.keys(value).length;
}

function idsOf(value) {
  const rows = Array.isArray(value)
    ? value
    : value?.receipts || value?.entries || value?.assets || value?.invoices || [];
  return new Set(rows.map((row) => String(row?.id || "")).filter(Boolean));
}

async function listFiles(dir) {
  const out = [];
  async function walk(current) {
    let entries = [];
    try {
      entries = await fs.readdir(current, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) await walk(full);
      else if (entry.name.endsWith(".json")) out.push(full);
    }
  }
  await walk(dir);
  return out;
}

const users = (await readJson(path.join(DATA, "users.json"), { users: [] })).users || [];
const userSummary = users
  .filter((user) => {
    const email = String(user.email || "").toLowerCase();
    const name = String(user.name || "").toLowerCase();
    return email === MATT || email === JOHN || name.includes("paterson") || email.includes("pato");
  })
  .map((user) => ({
    name: user.name,
    email: user.email,
    status: user.status,
    permissions: user.permissions,
    shares: user.shares,
  }));

const mattSharesToJohn = users
  .filter((user) => String(user.email || "").toLowerCase() === MATT)
  .flatMap((user) => [
    ...(user.shares?.pubOps || []),
    ...(user.shares?.logisticsOps || []),
  ])
  .map((email) => String(email).toLowerCase())
  .filter((email) => email === JOHN);

const ownersSharingWithJohn = users
  .filter((user) =>
    [...(user.shares?.pubOps || []), ...(user.shares?.logisticsOps || [])]
      .some((email) => String(email).toLowerCase() === JOHN)
  )
  .map((user) => user.email);

const mattRoot = path.join(DATA, "owners", MATT);
const johnRoot = path.join(DATA, "owners", JOHN);
const mattFiles = await listFiles(mattRoot);
const johnFiles = await listFiles(johnRoot);
const mattIds = new Set();
for (const file of mattFiles) {
  const value = await readJson(file, null);
  for (const id of idsOf(value)) mattIds.add(`${path.basename(file)}:${id}`);
}
const overlaps = [];
for (const file of johnFiles) {
  const value = await readJson(file, null);
  const text = JSON.stringify(value || "");
  const mentionsMatt = text.toLowerCase().includes(MATT);
  const sharedIds = [];
  for (const id of idsOf(value)) {
    const key = `${path.basename(file)}:${id}`;
    if (mattIds.has(key)) sharedIds.push(id);
  }
  if (mentionsMatt || sharedIds.length) {
    overlaps.push({
      file: path.relative(johnRoot, file),
      mentionsMatt,
      sharedIds: sharedIds.slice(0, 10),
      sharedIdCount: sharedIds.length,
    });
  }
}

function summarise(files, root) {
  return files.map((file) => ({
    file: path.relative(root, file),
    bytes: 0,
  }));
}

async function sizes(files, root) {
  const rows = [];
  for (const file of files) {
    const stat = await fs.stat(file);
    const value = await readJson(file, null);
    rows.push({
      file: path.relative(root, file),
      bytes: stat.size,
      rows: countRows(value),
    });
  }
  return rows.filter((row) => row.bytes > 2);
}

const pins = await readJson(path.join(DATA, "accounting-pins.json"), {});
const pinKeys = Object.keys(pins).map((key) => key.toLowerCase());

console.log(JSON.stringify({
  userSummary,
  mattSharesToJohn,
  ownersSharingWithJohn,
  johnExists: userSummary.some((user) => String(user.email).toLowerCase() === JOHN),
  mattExists: userSummary.some((user) => String(user.email).toLowerCase() === MATT),
  mattFileCount: mattFiles.length,
  johnFileCount: johnFiles.length,
  johnAccounting: await sizes(johnFiles, johnRoot),
  johnLedgerRows: countRows(await readJson(path.join(johnRoot, "accounting", "ledger.json"), [])),
  johnBankRows: countRows(await readJson(path.join(johnRoot, "accounting", "bank-accounts.json"), [])),
  johnInvoiceRows: countRows(await readJson(path.join(johnRoot, "accounting", "invoices.json"), [])),
  johnCustomerRows: countRows(await readJson(path.join(johnRoot, "accounting", "customers.json"), [])),
  johnEmployeeRows: countRows(await readJson(path.join(johnRoot, "accounting", "employees.json"), [])),
  johnPayrunRows: countRows(await readJson(path.join(johnRoot, "accounting", "payruns.json"), [])),
  johnReceiptRows: countRows(await readJson(path.join(johnRoot, "accounting", "receipts", "receipts.json"), { receipts: [] })),
  mattAccountingCounts: (await sizes(mattFiles, mattRoot))
    .filter((row) => row.file.startsWith("accounting"))
    .map((row) => ({ file: row.file, rows: row.rows })),
  overlaps,
  johnHasOwnPin: pinKeys.includes(JOHN),
  mattHasOwnPin: pinKeys.includes(MATT),
  pinKeysMatch: pinKeys.filter((key) => key === JOHN || key === MATT),
}, null, 2));
