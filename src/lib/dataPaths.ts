import path from "path";
import {
  getDataOwnerEmail,
  normalizeOwnerEmail,
} from "@/lib/dataOwnerContext";

/**
 * Where user JSON and future module data are stored.
 *
 * Local dev: defaults to `<project>/data`
 * Fly volume: set OZINTEL_DATA_DIR=/var/data (or your mount path)
 */
export function getDataDir(): string {
  const configured = process.env.OZINTEL_DATA_DIR?.trim();
  if (configured) {
    return path.resolve(configured);
  }
  return path.join(process.cwd(), "data");
}

export function getUsersFilePath(): string {
  return path.join(getDataDir(), "users.json");
}

/** Daily open counts for the public /bottleshop page. One small file. */
export function getBottleShopVisitsPath(): string {
  return path.join(getDataDir(), "bottleshop-visits.json");
}

/** On-screen signed documents. One index plus the PDF for each document. */
export function getSignDocsDir(): string {
  return path.join(getDataDir(), "sign-docs");
}

export function getSignDocsIndexPath(): string {
  return path.join(getSignDocsDir(), "index.json");
}

/** Repo-bundled seed file (used once when persistent disk is empty). */
export function getRepoSeedUsersPath(): string {
  return path.join(process.cwd(), "data", "users.json");
}

/**
 * Per-user module root: data/owners/{email}/…
 * Requires runWithDataOwner() (or an explicit ownerEmail).
 */
export function getOwnerDataRoot(ownerEmail?: string): string {
  const email = normalizeOwnerEmail(ownerEmail || getDataOwnerEmail() || "");
  if (!email) {
    throw new Error(
      "Data owner context missing — module data is siloed per user"
    );
  }
  // Keep path segment filesystem-safe (email is already lowercased).
  const safe = email.replace(/[/\\]/g, "_");
  return path.join(getDataDir(), "owners", safe);
}

function ownerOrThrow(): string {
  const email = getDataOwnerEmail();
  if (!email) {
    throw new Error(
      "Data owner context missing — module data is siloed per user"
    );
  }
  return email;
}

/** Pub Operations data folder (kegs, etc.) — siloed per owner. */
export function getPubOpsDataDir(): string {
  return path.join(getOwnerDataRoot(ownerOrThrow()), "operations", "pub");
}

export function getKegsFilePath(): string {
  return path.join(getPubOpsDataDir(), "kegs.json");
}

/** Closed monthly keg ledgers (read-only after archive). */
export function getKegsArchiveDir(): string {
  return path.join(getPubOpsDataDir(), "archives");
}

export function getKegsArchiveFilePath(month: string): string {
  return path.join(getKegsArchiveDir(), `kegs-${month}.json`);
}

/** Pub bottle shop catalogue + orders (JSON v1; Postgres later if needed). */
export function getBottleShopFilePath(): string {
  return path.join(getPubOpsDataDir(), "bottleshop.json");
}

/** Uploaded bottle thumbnails on the Fly volume (not git public/). */
export function getBottleShopPhotosDir(): string {
  return path.join(getPubOpsDataDir(), "bottleshop-photos");
}

export function getRepoSeedBottleShopPath(): string {
  return path.join(
    process.cwd(),
    "data",
    "operations",
    "pub",
    "bottleshop.json"
  );
}

/** Logistics Operations data folder (kegs, later freight) — siloed per owner. */
export function getLogisticsOpsDataDir(): string {
  return path.join(getOwnerDataRoot(ownerOrThrow()), "operations", "logistics");
}

export function getLogisticsKegsFilePath(): string {
  return path.join(getLogisticsOpsDataDir(), "kegs.json");
}

export function getLogisticsKegsArchiveDir(): string {
  return path.join(getLogisticsOpsDataDir(), "archives");
}

export function getLogisticsKegsArchiveFilePath(month: string): string {
  return path.join(getLogisticsKegsArchiveDir(), `kegs-${month}.json`);
}

/** Forestry Operations data folder (reports/photos) — siloed per owner. */
export function getForestryDataDir(): string {
  return path.join(getOwnerDataRoot(ownerOrThrow()), "operations", "forestry");
}

export function getForestryReportsFilePath(): string {
  return path.join(getForestryDataDir(), "reports.json");
}

export function getForestryPhotosDir(): string {
  return path.join(getForestryDataDir(), "photos");
}

/**
 * Accounting data folder — siloed per owner.
 * Lives on OZINTEL_DATA_DIR when set (Fly volume).
 */
export function getAccountingDataDir(): string {
  return path.join(getOwnerDataRoot(ownerOrThrow()), "accounting");
}

/**
 * Practice cashbook (EFTPOS nights + cash banked) — separate from live books.
 * Never writes ledger/COA; safe to wipe while shaping the workflow.
 */
export function getCashbookSandboxDir(): string {
  return path.join(getOwnerDataRoot(ownerOrThrow()), "cashbook-sandbox");
}

export function getCashbookSandboxClosesPath(): string {
  return path.join(getCashbookSandboxDir(), "nightly-closes.json");
}

/** Receipt totals copied into the sandbox as cash out. Not the live ledger. */
export function getCashbookSandboxCashOutPath(): string {
  return path.join(getCashbookSandboxDir(), "cash-out.json");
}

/** Payments typed in the sandbox (CUB and others). Not the live ledger. */
export function getCashbookSandboxMiscPaymentsPath(): string {
  return path.join(getCashbookSandboxDir(), "misc-payments.json");
}

/** Wholesale draught invoices typed in the sandbox. Not the live ledger. */
export function getCashbookSandboxInvoicesPath(): string {
  return path.join(getCashbookSandboxDir(), "invoices.json");
}

/**
 * Decision Brief (layer-3 BI) — separate silo from accounting/ops.
 * Pulls read-only signals from accounting; stores briefs, retailer links, scans.
 */
export function getDecisionBriefDataDir(): string {
  return path.join(getOwnerDataRoot(ownerOrThrow()), "decision-brief");
}

export function getDecisionBriefStorePath(): string {
  return path.join(getDecisionBriefDataDir(), "store.json");
}

/** Shared retailer registry + connect codes (not per-owner). */
export function getDecisionBriefGlobalDir(): string {
  return path.join(getDataDir(), "decision-brief");
}

export function getDecisionBriefRetailersPath(): string {
  return path.join(getDecisionBriefGlobalDir(), "retailers.json");
}

export function getDecisionBriefInstallersPath(): string {
  return path.join(getDecisionBriefGlobalDir(), "installers.json");
}

/** Shared Intel Conflict & Energy narrative (admin-authored, all users read). */
export function getConflictEnergyNotesPath(): string {
  return path.join(getDecisionBriefGlobalDir(), "conflict-energy.json");
}

/**
 * Find Someone — global cross-user store (not per-owner).
 * Posts are anonymous in the UI; emails stay server-side only.
 */
export function getFindSomeoneDir(): string {
  return path.join(getDataDir(), "find-someone");
}

export function getFindSomeonePostsPath(): string {
  return path.join(getFindSomeoneDir(), "posts.json");
}

export function getFindSomeoneAnswersPath(): string {
  return path.join(getFindSomeoneDir(), "answers.json");
}

export function getFindSomeoneMessagesPath(): string {
  return path.join(getFindSomeoneDir(), "messages.json");
}

/** Shared Forum posts. One small file. */
export function getForumPostsPath(): string {
  return path.join(getDataDir(), "forum-posts.json");
}

/** One record per login of which legal pages they ticked. */
export function getLegalAcceptPath(): string {
  return path.join(getDataDir(), "legal-acceptances.json");
}

export function getLedgerFilePath(): string {
  return path.join(getAccountingDataDir(), "ledger.json");
}

export function getCoaFilePath(): string {
  return path.join(getAccountingDataDir(), "coa.json");
}

export function getAccountingRulesFilePath(): string {
  return path.join(getAccountingDataDir(), "rules.json");
}

export function getBankAccountsFilePath(): string {
  return path.join(getAccountingDataDir(), "bank-accounts.json");
}

/** Statement closing balances typed on the reconciliation screen. */
export function getReconciliationsFilePath(): string {
  return path.join(getAccountingDataDir(), "reconciliations.json");
}

export function getCustomersFilePath(): string {
  return path.join(getAccountingDataDir(), "customers.json");
}

export function getInvoicesFilePath(): string {
  return path.join(getAccountingDataDir(), "invoices.json");
}

/** Bank statement lines waiting to be committed to the journal. */
export function getImportBatchFilePath(): string {
  return path.join(getAccountingDataDir(), "import-batch.json");
}

/**
 * Token hash → owner email. One small file, so a feed post does not scan silos.
 * The raw token and signing secret stay in the owner's own feed file.
 */
export function getBankFeedIndexPath(): string {
  return path.join(getDataDir(), "bank-feed-index.json");
}

/** This owner's Redbark feed address, signing secret, and account map. */
export function getBankFeedFilePath(): string {
  return path.join(getAccountingDataDir(), "bank-feed.json");
}

/** Redbark rows held for review. Not the import batch and not the journal. */
export function getBankFeedInboxPath(): string {
  return path.join(getAccountingDataDir(), "bank-feed-inbox.json");
}

/**
 * Live feed rows on or before 30 September 2026.
 * Kept out of the journal so they are not lodged a second time.
 */
export function getBankFeedArchivePath(): string {
  return path.join(getAccountingDataDir(), "bank-feed-archive.json");
}

/** Products and services that can be dropped onto an invoice. */
export function getInvoiceItemsFilePath(): string {
  return path.join(getAccountingDataDir(), "invoice-items.json");
}

export function getEmployeesFilePath(): string {
  return path.join(getAccountingDataDir(), "employees.json");
}

export function getPayRunsFilePath(): string {
  return path.join(getAccountingDataDir(), "payruns.json");
}

/** Per-owner fixed-asset register + depreciation run history (never a shared seed). */
export function getAssetsFilePath(): string {
  return path.join(getAccountingDataDir(), "assets.json");
}

export function getAccountingSettingsFilePath(): string {
  return path.join(getAccountingDataDir(), "settings.json");
}

export function getBasPeriodsFilePath(): string {
  return path.join(getAccountingDataDir(), "bas-periods.json");
}

/** Receipt evidence files + metadata (ATO-justifiable expense attachments). */
export function getReceiptsDir(): string {
  return path.join(getAccountingDataDir(), "receipts");
}

export function getReceiptsMetaFilePath(): string {
  return path.join(getReceiptsDir(), "receipts.json");
}

/** Per-owner receipt shop chips (alias / label / bank terms). */
export function getMerchantsFilePath(): string {
  return path.join(getAccountingDataDir(), "merchants.json");
}

/** Dated notes for the ATO and the accountant. One file, this account only. */
export function getAtoNotesFilePath(): string {
  return path.join(getAccountingDataDir(), "ato-notes.json");
}

export function getReceiptFilesDir(): string {
  return path.join(getReceiptsDir(), "files");
}

/** Repo-bundled chart of accounts (product template, not live books). */
export function getRepoSeedCoaPath(): string {
  return path.join(process.cwd(), "data", "coa.json");
}

/** Repo bank-rule pack — only copied when that user explicitly restores rules. */
export function getRepoSeedRulesPath(): string {
  return path.join(process.cwd(), "src", "core", "rules", "rules.json");
}

/** Pre-silo legacy paths (migration only). */
export function getLegacyPubOpsDataDir(): string {
  return path.join(getDataDir(), "operations", "pub");
}

export function getLegacyForestryDataDir(): string {
  return path.join(getDataDir(), "operations", "forestry");
}

export function getLegacyAccountingDataDir(): string {
  return path.join(getDataDir(), "accounting");
}
