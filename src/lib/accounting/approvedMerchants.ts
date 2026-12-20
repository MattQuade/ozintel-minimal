/**
 * Closed list of shops we capture receipts from.
 * OCR may only suggest these aliases; the confirm UI always offers this list.
 * Bank matching uses `bankTerms` against the statement description.
 */

export type ApprovedMerchant = {
  alias: string;
  label: string;
  /** Phrases that appear on the bank line. */
  bankTerms: string[];
  /** Letter-only needles to find in OCR (garbled logos included). */
  ocrKeys: string[];
  /** Extra typed aliases that mean the same shop (woolworths → ww). */
  alsoAliases?: string[];
};

export const APPROVED_RECEIPT_MERCHANTS: ApprovedMerchant[] = [
  {
    alias: "ww",
    label: "Woolworths",
    bankTerms: ["woolworths", "woolies"],
    ocrKeys: [
      "woolworths",
      "woolworth",
      "woolies",
      "woolwor",
      "woolkor",
      "freshfoodpeople",
    ],
    alsoAliases: ["woolworths", "woolies"],
  },
  {
    alias: "aldi",
    label: "Aldi",
    bankTerms: ["aldi"],
    ocrKeys: ["aldi", "aldstores", "altstores"],
  },
  {
    alias: "coles",
    label: "Coles",
    bankTerms: ["coles"],
    ocrKeys: ["coles"],
  },
  {
    alias: "danmurphys",
    label: "Dan Murphys",
    bankTerms: ["dan murphy", "dan murphys"],
    ocrKeys: ["danmurphys", "danmurphy", "danmurph"],
  },
  {
    alias: "reddy",
    label: "Reddy Express",
    bankTerms: ["reddy", "reddy express"],
    ocrKeys: ["reddyexpress", "reddy"],
  },
  {
    alias: "bws",
    label: "BWS",
    bankTerms: ["bws"],
    ocrKeys: ["bws"],
  },
  {
    alias: "iga",
    label: "IGA",
    bankTerms: ["iga"],
    ocrKeys: ["iga"],
  },
  {
    alias: "ampol",
    label: "Ampol",
    bankTerms: ["ampol", "caltex"],
    ocrKeys: ["ampol", "anpol", "caltex"],
    alsoAliases: ["caltex"],
  },
  {
    alias: "bp",
    label: "BP",
    bankTerms: ["bp"],
    ocrKeys: ["bp"],
  },
  {
    alias: "shell",
    label: "Shell",
    bankTerms: ["shell"],
    ocrKeys: ["shell"],
  },
  {
    alias: "pe",
    label: "Pearl Energy",
    bankTerms: ["pearl", "pearl energy"],
    ocrKeys: ["pearlenergy", "pearl"],
    alsoAliases: ["pearl"],
  },
  {
    alias: "united",
    label: "United",
    bankTerms: ["united"],
    ocrKeys: ["unitedpetroleum", "united"],
  },
  {
    alias: "bunnings",
    label: "Bunnings",
    bankTerms: ["bunnings"],
    ocrKeys: ["bunnings"],
  },
  {
    alias: "officeworks",
    label: "Officeworks",
    bankTerms: ["officeworks"],
    ocrKeys: ["officeworks"],
  },
  {
    alias: "ferndale",
    label: "Ferndale",
    bankTerms: ["ferndale"],
    ocrKeys: ["ferndale"],
  },
  {
    alias: "linen",
    label: "Linen",
    bankTerms: ["linen"],
    ocrKeys: ["linen"],
  },
  {
    alias: "blamey",
    label: "Blamey",
    bankTerms: ["blamey", "blamey hotel"],
    ocrKeys: ["blameyhotel", "blamey"],
  },
  {
    alias: "supagas",
    label: "Supagas",
    bankTerms: ["supagas", "supa gas"],
    ocrKeys: ["supagas"],
  },
  {
    alias: "solo",
    label: "Solo",
    bankTerms: ["solo"],
    ocrKeys: ["solo"],
  },
];

/** Shops added after a silo already saved its supplier list. */
export const ADDED_RECEIPT_MERCHANTS = APPROVED_RECEIPT_MERCHANTS.filter((m) =>
  m.alias === "blamey" || m.alias === "supagas" || m.alias === "solo"
);

export function approvedMerchantByAliasFrom(
  merchants: ApprovedMerchant[],
  alias: string
): ApprovedMerchant | undefined {
  const key = String(alias || "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
  if (!key) return undefined;
  return merchants.find(
    (m) => m.alias === key || (m.alsoAliases || []).includes(key)
  );
}

export function approvedMerchantByAlias(
  alias: string
): ApprovedMerchant | undefined {
  return approvedMerchantByAliasFrom(APPROVED_RECEIPT_MERCHANTS, alias);
}

/** Bank-line match phrases keyed by every typed alias we accept. */
export function approvedAliasBankTermsFrom(
  merchants: ApprovedMerchant[]
): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const m of merchants) {
    out[m.alias] = m.bankTerms;
    for (const extra of m.alsoAliases || []) {
      out[extra] = m.bankTerms;
    }
  }
  return out;
}

export function approvedAliasBankTerms(): Record<string, string[]> {
  return approvedAliasBankTermsFrom(APPROVED_RECEIPT_MERCHANTS);
}
