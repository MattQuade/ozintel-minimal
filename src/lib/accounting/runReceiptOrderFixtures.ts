/**
 * Receipt ledger numbers run across each Australian financial year.
 * Run: npx tsx src/lib/accounting/runReceiptOrderFixtures.ts
 */

import {
  auFyQuarterStart,
  ledgerNumbersCurrent,
  parseReceiptAmount,
  parseReceiptDay,
  receiptArchiveFolderId,
  receiptArchiveFolderTitle,
  receiptArchiveFolders,
  receiptStaysLive,
  snapSydneyDay,
  withLedgerNumbers,
  type DatedReceipt,
} from "@/lib/accounting/receiptOrder";

type Check = { name: string; ok: boolean; detail: string };

function eq(name: string, actual: unknown, expected: unknown): Check {
  const ok = actual === expected;
  return {
    name,
    ok,
    detail: ok ? String(actual) : `expected ${expected}, got ${actual}`,
  };
}

function receipt(
  id: string,
  date: string | null,
  uploadedAt: string
): DatedReceipt {
  return {
    id,
    uploadedAt,
    ...(date ? { docket: { date } } : { docket: {} }),
  };
}

function numbers(rows: DatedReceipt[]): string {
  return withLedgerNumbers(rows)
    .map((row) => `${row.id}:${row.ledgerNo}`)
    .join(",");
}

function run(): Check[] {
  const checks: Check[] = [];

  checks.push(eq("quarter 30 Jun", auFyQuarterStart("2026-06-30"), "2026-04-01"));
  checks.push(eq("quarter 1 Jul", auFyQuarterStart("2026-07-01"), "2026-07-01"));
  checks.push(eq("quarter 30 Sep", auFyQuarterStart("2026-09-30"), "2026-07-01"));
  checks.push(eq("quarter 1 Oct", auFyQuarterStart("2026-10-01"), "2026-10-01"));
  checks.push(eq("quarter 31 Dec", auFyQuarterStart("2026-12-31"), "2026-10-01"));
  checks.push(eq("quarter 1 Jan", auFyQuarterStart("2027-01-01"), "2027-01-01"));
  checks.push(eq("quarter 31 Mar", auFyQuarterStart("2027-03-31"), "2027-01-01"));
  checks.push(eq("quarter 1 Apr", auFyQuarterStart("2027-04-01"), "2027-04-01"));

  checks.push(eq("ignore receipt clock", parseReceiptDay("30/06/2026 23:59"), "2026-06-30"));
  checks.push(eq("july slash date", parseReceiptDay("01/07/2026 00:01"), "2026-07-01"));
  checks.push(eq("hyphen month", parseReceiptDay("15-Aug-2026"), "2026-08-15"));
  checks.push(eq("month first", parseReceiptDay("Aug 15, 2026"), "2026-08-15"));
  checks.push(eq("plain amount", parseReceiptAmount("79.13"), 79.13));
  checks.push(eq("dollar amount", parseReceiptAmount("$79.13"), 79.13));
  checks.push(eq("blank amount rejected", parseReceiptAmount(""), null));
  checks.push(eq("zero amount rejected", parseReceiptAmount("0"), null));
  checks.push(eq("compact aldi date", parseReceiptDay("18AUG26"), "2026-08-18"));
  checks.push(eq("compact november date", parseReceiptDay("14NOV26"), "2026-11-14"));
  checks.push(eq("ocr oct date", parseReceiptDay("270CT26"), "2026-10-27"));
  checks.push(eq("spaced year date", parseReceiptDay("15-10 26"), "2026-10-15"));
  checks.push(eq("dotted short year", parseReceiptDay("16.12.26"), "2026-12-16"));
  checks.push(eq("month and year only stays unread", parseReceiptDay("August 2026"), null));
  checks.push(eq("compact august files to first quarter", receiptArchiveFolderId("18AUG26"), "q1-2026-2027"));
  checks.push(eq("ocr october files to october", receiptArchiveFolderId("090CT26"), "2026-2027-10"));
  checks.push(eq("compact november leaves the live list", receiptStaysLive("18NOV26", "2026-12-20"), false));
  checks.push(eq("compact december stays live", receiptStaysLive("11DEC26", "2026-12-20"), true));
  checks.push(eq("last year folder", receiptArchiveFolderId("30/06/2026"), "fy-2025-2026"));
  checks.push(eq("first quarter folder", receiptArchiveFolderId("01/07/2026"), "q1-2026-2027"));
  checks.push(eq("september stays in first quarter", receiptArchiveFolderId("30/09/2026"), "q1-2026-2027"));
  checks.push(eq("october folder", receiptArchiveFolderTitle(receiptArchiveFolderId("01/10/2026") || ""), "2nd Qrtr Oct 2026-2027"));
  checks.push(eq("november folder", receiptArchiveFolderTitle(receiptArchiveFolderId("30/11/2026") || ""), "2nd Qrtr Nov 2026-2027"));
  checks.push(eq("january folder", receiptArchiveFolderTitle(receiptArchiveFolderId("01/01/2027") || ""), "3rd Qrtr Jan 2026-2027"));
  checks.push(eq("no date has no folder", receiptArchiveFolderId(""), null));
  checks.push(eq("december stays live in december", receiptStaysLive("04/12/2026", "2026-12-20"), true));
  checks.push(eq("november is archived in december", receiptStaysLive("03/11/2026", "2026-12-20"), false));
  checks.push(eq("unread date stays live", receiptStaysLive("", "2026-12-20"), true));
  checks.push(
    eq(
      "december folder waits until january",
      receiptArchiveFolders(["04/12/2026"], "2026-12-20").some((folder) => folder.id === "2026-2027-12"),
      false
    )
  );
  checks.push(
    eq(
      "december folder opens in january",
      receiptArchiveFolders(["04/12/2026"], "2027-01-02").some((folder) => folder.id === "2026-2027-12"),
      true
    )
  );

  checks.push(
    eq(
      "snap just before 1 July Sydney",
      snapSydneyDay("2026-06-30T13:59:00.000Z"),
      "2026-06-30"
    )
  );
  checks.push(
    eq(
      "snap at 1 July Sydney",
      snapSydneyDay("2026-06-30T14:00:00.000Z"),
      "2026-07-01"
    )
  );

  const across = [
    receipt("jun", "30/06/2026", "2026-07-02T01:00:00.000Z"),
    receipt("jul", "01/07/2026", "2026-07-02T02:00:00.000Z"),
    receipt("sep", "30/09/2026", "2026-10-02T01:00:00.000Z"),
    receipt("oct", "01/10/2026", "2026-10-02T02:00:00.000Z"),
    receipt("dec", "31/12/2026", "2027-01-02T01:00:00.000Z"),
    receipt("jan", "01/01/2027", "2027-01-02T02:00:00.000Z"),
    receipt("mar", "31/03/2027", "2027-04-02T01:00:00.000Z"),
    receipt("apr", "01/04/2027", "2027-04-02T02:00:00.000Z"),
  ];
  checks.push(
    eq(
      "financial year keeps counting after September",
      numbers(across),
      "jun:1,jul:1,sep:2,oct:3,dec:4,jan:5,mar:6,apr:7"
    )
  );

  const sameDay = [
    receipt("later", "15/07/2026 18:45", "2026-07-15T08:00:00.000Z"),
    receipt("earlier", "15/07/2026", "2026-07-15T01:00:00.000Z"),
  ];
  checks.push(eq("same day keeps snap order", numbers(sameDay), "earlier:1,later:2"));

  const beforeInsert = [
    receipt("jul10", "10/07/2026", "2026-07-10T01:00:00.000Z"),
    receipt("jul20", "20/07/2026", "2026-07-11T01:00:00.000Z"),
    receipt("oct1", "01/10/2026", "2026-10-01T01:00:00.000Z"),
  ];
  const afterInsert = [
    ...beforeInsert,
    receipt("jul5", "05/07/2026", "2026-07-21T01:00:00.000Z"),
  ];
  checks.push(
    eq(
      "earlier date inserts inside the quarter",
      numbers(afterInsert),
      "jul5:1,jul10:2,jul20:3,oct1:4"
    )
  );

  const afterDelete = afterInsert.filter((row) => row.id !== "jul10");
  checks.push(
    eq(
      "delete closes the gap inside the quarter",
      numbers(afterDelete),
      "jul5:1,jul20:2,oct1:3"
    )
  );

  const byReceiptDate = [
    receipt("snapped-first", "02/11/2026", "2026-11-02T01:00:00.000Z"),
    receipt("dated-earlier", "01/04/2026", "2026-11-10T01:00:00.000Z"),
  ];
  checks.push(
    eq(
      "earlier receipt date comes first even when snapped later",
      numbers(byReceiptDate),
      "dated-earlier:1,snapped-first:1"
    )
  );

  const undated = [
    receipt("dated-jun", "20/06/2026", "2026-06-21T01:00:00.000Z"),
    receipt("dated-jul", "02/07/2026", "2026-07-03T01:00:00.000Z"),
    receipt("bare-jun", null, "2026-06-25T01:00:00.000Z"),
    receipt("bare-jul", null, "2026-07-04T01:00:00.000Z"),
  ];
  checks.push(
    eq(
      "undated stay after dated receipts in snap order",
      numbers(undated),
      "dated-jun:1,dated-jul:1,bare-jun:undefined,bare-jul:undefined"
    )
  );

  const numbered = withLedgerNumbers(afterInsert);
  checks.push(eq("numbers current after assign", ledgerNumbersCurrent(numbered), true));
  const stale = numbered.map((row) =>
    row.id === "jul5" ? { ...row, ledgerNo: 9 } : row
  );
  checks.push(eq("stale number is not current", ledgerNumbersCurrent(stale), false));

  return checks;
}

const results = run();
const failed = results.filter((c) => !c.ok);
for (const c of results) {
  console.log(`${c.ok ? "ok" : "FAIL"}  ${c.name}  ${c.detail}`);
}
if (failed.length) {
  console.error(`\n${failed.length} receipt order fixture(s) failed`);
  process.exit(1);
}
console.log(`\n${results.length} receipt order fixtures passed`);
