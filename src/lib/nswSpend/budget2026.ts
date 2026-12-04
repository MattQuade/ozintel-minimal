/**
 * NSW cluster spend for 2026–27, taken from Budget Paper No. 4
 * Agency Expense Summary tables (expenses and capital, $ million).
 *
 * A department's "funding distribution to agencies" is left out. That
 * money is already in the agency rows, so it is counted once.
 *
 * Transport is the exception: Budget Paper 4 publishes an eliminated
 * Total Transport figure, and the agency rows underneath still overlap.
 */

export type SpendNode = {
  name: string;
  /** 2026–27 budget expenses, $ million. */
  expenses: number;
  children?: SpendNode[];
};

export type SpendLine = {
  name: string;
  /** 2026–27 budget expenses, $ million. */
  expenses: number;
  /** 2026–27 budget capital expenditure, $ million. Null when the paper has no figure. */
  capital: number | null;
  /** How this agency's expenses are split in its operating statement. */
  children?: SpendNode[];
};

export type SpendCluster = {
  id: string;
  name: string;
  lines: SpendLine[];
  /**
   * Published total that is not the sum of `lines`.
   * Used for Transport, where the paper removes transactions between its own agencies.
   */
  publishedExpenses?: number;
  publishedCapital?: number | null;
  note?: string;
};

export const NSW_SPEND_SOURCE = {
  title: "NSW Budget 2026–27, Budget Paper No. 4",
  url: "https://www.nsw.gov.au/business-and-economy/nsw-budget/2026-27-budget-papers",
  handedDown: "23 June 2026",
  generalGovernmentExpensesBillion: 133.0,
  generalGovernmentSource:
    "Budget Paper No. 1, general government expenses for 2026–27",
};

export const NSW_SPEND_CLUSTERS: SpendCluster[] = [
  {
    id: "health",
    name: "Health",
    lines: [
      { name: "Ministry of Health", expenses: 36751.4, capital: 3501.5 },
      { name: "Health Care Complaints Commission", expenses: 31.2, capital: 0.1 },
      { name: "Mental Health Commission of New South Wales", expenses: 10.2, capital: null },
    ],
  },
  {
    id: "education",
    name: "Education",
    lines: [
      { name: "Department of Education", expenses: 25652.6, capital: 3091.7 },
      { name: "TAFE Commission", expenses: 2458.6, capital: 233.2 },
      { name: "NSW Childcare and Economic Opportunity Fund Board", expenses: 650.0, capital: null },
      { name: "NSW Education Standards Authority", expenses: 267.2, capital: 14.4 },
      { name: "NSW Early Learning Commission", expenses: 94.7, capital: null },
    ],
  },
  {
    id: "communities",
    name: "Communities and Justice",
    lines: [
      { name: "Department of Communities and Justice", expenses: 12012.3, capital: 1373.0 },
      { name: "NSW Police Force", expenses: 5582.6, capital: 399.0 },
      { name: "Corrective Services NSW", expenses: 2456.6, capital: 112.9 },
      { name: "Fire and Rescue NSW", expenses: 1213.8, capital: 105.2 },
      { name: "NSW Rural Fire Service", expenses: 669.2, capital: 70.9 },
      { name: "Legal Aid Commission of New South Wales", expenses: 638.2, capital: 7.7 },
      { name: "Office of the Director of Public Prosecutions", expenses: 287.6, capital: 2.6 },
      { name: "NSW State Emergency Service", expenses: 263.7, capital: 22.7 },
      { name: "Aboriginal Housing Office", expenses: 249.2, capital: 151.9 },
      { name: "NSW Trustee and Guardian", expenses: 142.5, capital: 13.4 },
      { name: "Crown Solicitor’s Office", expenses: 94.6, capital: 2.0 },
      { name: "Multicultural NSW", expenses: 81.9, capital: 1.5 },
      { name: "Office of the Children’s Guardian", expenses: 81.7, capital: 0.4 },
      { name: "New South Wales Crime Commission", expenses: 46.4, capital: 1.6 },
      { name: "Judicial Commission of New South Wales", expenses: 8.7, capital: 1.2 },
      { name: "Home Purchase Assistance Fund", expenses: 7.0, capital: null },
    ],
  },
  {
    id: "treasury",
    name: "Treasury",
    note: "Includes Treasury’s administered items and its agencies. The department’s own running costs are the small Treasury line.",
    lines: [
      { name: "Administered items", expenses: 14618.1, capital: null },
      { name: "NSW Self Insurance Corporation", expenses: 5610.9, capital: 0.2 },
      { name: "Electricity Retained Interest Corporation – Ausgrid", expenses: 452.3, capital: null },
      { name: "Infrastructure NSW", expenses: 333.7, capital: 24.2 },
      { name: "Treasury", expenses: 230.0, capital: 9.6 },
      { name: "Electricity Retained Interest Corporation – Endeavour Energy", expenses: 161.8, capital: null },
      { name: "Workers' Compensation (Dust Diseases) Authority", expenses: 118.4, capital: 0.3 },
      { name: "Port Botany Lessor Ministerial Holding Corporation", expenses: 12.2, capital: null },
      { name: "Alpha Distribution Ministerial Holding Corporation", expenses: 9.1, capital: null },
      { name: "Electricity Assets Ministerial Holding Corporation", expenses: 8.0, capital: null },
      { name: "Port Kembla Lessor Ministerial Holding Corporation", expenses: 5.2, capital: null },
      { name: "Electricity Transmission Ministerial Holding Corporation", expenses: 4.5, capital: null },
      { name: "Epsilon Distribution Ministerial Holding Corporation", expenses: 3.0, capital: null },
      { name: "Liability Management Ministerial Corporation", expenses: 0.3, capital: null },
      { name: "Port of Newcastle Lessor Ministerial Holding Corporation", expenses: 0.3, capital: null },
    ],
  },
  {
    id: "transport",
    name: "Transport",
    publishedExpenses: 20350.3,
    publishedCapital: 15246.1,
    note: "Headline is Budget Paper 4’s eliminated Total Transport (general government plus rail and ferry corporations). The rows below still include money that moves between Transport agencies, so they add to more than the headline.",
    lines: [
      { name: "Transport for NSW", expenses: 18585.7, capital: 8750.6 },
      { name: "Sydney Trains", expenses: 7144.4, capital: 2325.0 },
      { name: "Transport Asset Manager of New South Wales", expenses: 2320.2, capital: 1835.3 },
      { name: "Sydney Metro", expenses: 1489.3, capital: 4502.5 },
      { name: "NSW Trains", expenses: 517.4, capital: 206.8 },
      { name: "NSW Motorways", expenses: 30.5, capital: null },
      { name: "Sydney Ferries", expenses: 21.7, capital: 31.8 },
      { name: "Office of Transport Safety Investigations", expenses: 9.6, capital: 0.2 },
    ],
  },
  {
    id: "climate",
    name: "Climate Change, Energy, the Environment and Water",
    lines: [
      { name: "Department of Climate Change, Energy, the Environment and Water", expenses: 4441.8, capital: 715.3 },
      { name: "Environment Protection Authority", expenses: 355.1, capital: 4.4 },
      { name: "Energy Corporation of New South Wales", expenses: 225.6, capital: 1250.3 },
      { name: "Water Administration Ministerial Corporation", expenses: 128.5, capital: 65.0 },
      { name: "Energy Security Corporation", expenses: 98.3, capital: 0.1 },
      { name: "Environmental Trust", expenses: 80.8, capital: null },
      { name: "Biodiversity Conservation Trust of NSW", expenses: 62.7, capital: 15.2 },
      { name: "Natural Resources Access Regulator", expenses: 53.4, capital: null },
    ],
  },
  {
    id: "customer",
    name: "Customer Service",
    lines: [
      { name: "Department of Customer Service", expenses: 2032.1, capital: 101.5 },
      { name: "State Insurance Regulatory Authority", expenses: 871.4, capital: 5.6 },
      { name: "Service NSW", expenses: 749.7, capital: 30.5 },
      { name: "Long Service Corporation", expenses: 411.5, capital: 0.3 },
      { name: "New South Wales Government Telecommunications Authority", expenses: 378.8, capital: 188.1 },
      { name: "SafeWork NSW", expenses: 230.1, capital: 3.8 },
      { name: "Office of the Independent Review Officer", expenses: 150.6, capital: null },
      { name: "Rental Bond Board", expenses: 95.1, capital: null },
      { name: "Information and Privacy Commission", expenses: 9.4, capital: 0.2 },
    ],
  },
  {
    id: "planning",
    name: "Planning, Housing and Infrastructure",
    note: "Includes the paper’s $35.8 million for other funds and trusts in this portfolio.",
    lines: [
      { name: "Department of Planning, Housing and Infrastructure", expenses: 1983.5, capital: 75.3 },
      { name: "Property and Development NSW", expenses: 908.7, capital: 376.5 },
      { name: "Sydney Olympic Park Authority", expenses: 230.7, capital: 20.9 },
      { name: "Royal Botanic Gardens and Domain Trust", expenses: 89.7, capital: 17.7 },
      { name: "Planning Ministerial Corporation", expenses: 71.1, capital: 109.3 },
      { name: "Centennial Park and Moore Park Trust", expenses: 69.2, capital: 29.1 },
      { name: "Western Parkland City Authority", expenses: 59.5, capital: 222.5 },
      { name: "Western Sydney Parklands Trust", expenses: 37.1, capital: 9.3 },
      { name: "Other funds and trusts", expenses: 35.8, capital: null },
      { name: "Bays West Delivery Authority", expenses: 29.6, capital: null },
      { name: "Hunter and Central Coast Development Corporation", expenses: 18.5, capital: 0.5 },
      { name: "Greater Sydney Parklands Trust", expenses: 17.5, capital: 77.0 },
      { name: "Lands Administration Ministerial Corporation", expenses: 6.7, capital: null },
      { name: "Luna Park Reserve Trust", expenses: 1.9, capital: null },
    ],
  },
  {
    id: "premier",
    name: "Premier",
    lines: [
      { name: "NSW Reconstruction Authority", expenses: 1631.0, capital: 20.0 },
      { name: "Premier’s Department", expenses: 673.0, capital: 15.6 },
      { name: "Natural Resources Commission", expenses: 8.7, capital: 0.1 },
    ],
  },
  {
    id: "primary",
    name: "Primary Industries and Regional Development",
    lines: [
      { name: "Department of Primary Industries and Regional Development", expenses: 1722.4, capital: 69.0 },
      { name: "Local Land Services", expenses: 264.5, capital: 7.9 },
      { name: "Regional Growth NSW Development Corporation", expenses: 125.4, capital: null },
      { name: "New South Wales Rural Assistance Authority", expenses: 67.2, capital: null },
      { name: "NSW Food Authority", expenses: 22.2, capital: 1.1 },
    ],
  },
  {
    id: "creative",
    name: "Creative Industries, Tourism, Hospitality and Sport",
    lines: [
      { name: "Department of Creative Industries, Tourism, Hospitality and Sport", expenses: 702.1, capital: 58.1 },
      { name: "Destination NSW", expenses: 310.5, capital: 0.2 },
      { name: "Office of Sport", expenses: 251.2, capital: 41.4 },
      { name: "Museum of Applied Arts and Sciences", expenses: 145.2, capital: 110.8 },
      { name: "State Library of New South Wales", expenses: 120.7, capital: 20.3 },
      { name: "Art Gallery of New South Wales", expenses: 111.0, capital: 15.1 },
      { name: "Museums of History NSW", expenses: 91.3, capital: 13.5 },
      { name: "Australian Museum", expenses: 79.6, capital: 20.1 },
      { name: "NSW Independent Casino Commission", expenses: 21.1, capital: null },
      { name: "Independent Liquor and Gaming Authority", expenses: 5.1, capital: null },
      { name: "State Records Authority NSW", expenses: 3.8, capital: null },
    ],
  },
  {
    id: "integrity",
    name: "Integrity agencies",
    lines: [
      { name: "New South Wales Electoral Commission", expenses: 330.7, capital: 0.1 },
      { name: "Audit Office of New South Wales", expenses: 94.9, capital: 2.2 },
      { name: "Independent Commission Against Corruption", expenses: 61.2, capital: 45.6 },
      { name: "Ombudsman's Office", expenses: 60.7, capital: 0.5 },
      { name: "Law Enforcement Conduct Commission", expenses: 35.1, capital: 1.0 },
    ],
  },
  {
    id: "legislature",
    name: "The Legislature",
    lines: [{ name: "The Legislature", expenses: 280.4, capital: 33.1 }],
  },
  {
    id: "cabinet",
    name: "Cabinet",
    lines: [
      { name: "The Cabinet Office", expenses: 89.9, capital: null },
      { name: "Independent Pricing and Regulatory Tribunal", expenses: 50.6, capital: 0.2 },
      { name: "Parliamentary Counsel's Office", expenses: 14.7, capital: 0.4 },
    ],
  },
];

export function roundMillions(value: number): number {
  return Math.round(value * 10) / 10;
}

export function clusterExpenses(cluster: SpendCluster): number {
  if (typeof cluster.publishedExpenses === "number") return cluster.publishedExpenses;
  return roundMillions(cluster.lines.reduce((sum, line) => sum + line.expenses, 0));
}

export function clusterCapital(cluster: SpendCluster): number | null {
  if (typeof cluster.publishedCapital === "number") return cluster.publishedCapital;
  const known = cluster.lines.filter((line) => typeof line.capital === "number");
  if (known.length === 0) return null;
  return roundMillions(known.reduce((sum, line) => sum + (line.capital || 0), 0));
}

export function totalClusterExpenses(): number {
  return roundMillions(NSW_SPEND_CLUSTERS.reduce((sum, cluster) => sum + clusterExpenses(cluster), 0));
}

/**
 * What the NSW government itself pays for new assets in 2026–27.
 * Budget Paper No. 1, Table A.8 (general government, by function)
 * and Table A.9 (government businesses).
 * These purchases include buildings, roads, rail, plant and technology.
 */
export const NSW_ASSET_PURCHASES = {
  /** Non-financial public sector capital expenditure, Table 1.2. */
  consolidated: 30171,
  generalGovernment: 21876,
  businesses: 8286,
  functions: [
    { name: "Transport", amount: 11157 },
    { name: "Health", amount: 2931 },
    { name: "Education", amount: 2804 },
    { name: "Public order and safety", amount: 1794 },
    { name: "Economic affairs", amount: 1314 },
    { name: "Environmental protection", amount: 609 },
    { name: "General public services", amount: 416 },
    { name: "Recreation, culture and religion", amount: 328 },
    { name: "Housing and community amenities", amount: 304 },
    { name: "Social protection", amount: 219 },
  ],
};

const assetFunctionSum = roundMillions(
  NSW_ASSET_PURCHASES.functions.reduce((sum, row) => sum + row.amount, 0)
);
if (assetFunctionSum !== NSW_ASSET_PURCHASES.generalGovernment) {
  throw new Error(
    `Asset purchases by function ${assetFunctionSum} do not match ${NSW_ASSET_PURCHASES.generalGovernment}`
  );
}

/**
 * Grants and subsidies the general government pays in 2026–27.
 * Budget Paper No. 1, Table A.5. Amounts are $ million.
 * Commonwealth money that NSW only passes on is `passedOn` and is not part of `total`.
 * Capital recipient lines round $1 million above the capital total, so they are not a split.
 */
export const NSW_COMMUNITY_GRANTS = {
  total: 24942,
  passedOn: 6859,
  current: {
    total: 23492,
    recipients: [
      { name: "Private and not-for-profit", amount: 11589 },
      { name: "Other government sectors", amount: 9568 },
      { name: "Local government", amount: 2335 },
    ],
  },
  capital: {
    total: 1450,
    recipients: [
      { name: "Local government", amount: 1040 },
      { name: "Private and not-for-profit", amount: 236 },
      { name: "Other government sectors", amount: 175 },
    ],
  },
};

const currentGrantSum = NSW_COMMUNITY_GRANTS.current.recipients.reduce(
  (sum, row) => sum + row.amount,
  0
);
if (currentGrantSum !== NSW_COMMUNITY_GRANTS.current.total) {
  throw new Error(
    `Current grants ${currentGrantSum} do not match ${NSW_COMMUNITY_GRANTS.current.total}`
  );
}
if (
  NSW_COMMUNITY_GRANTS.current.total + NSW_COMMUNITY_GRANTS.capital.total !==
  NSW_COMMUNITY_GRANTS.total
) {
  throw new Error("Current and capital grants do not match the grants total");
}
const capitalGrantSum = NSW_COMMUNITY_GRANTS.capital.recipients.reduce(
  (sum, row) => sum + row.amount,
  0
);
if (capitalGrantSum === NSW_COMMUNITY_GRANTS.capital.total) {
  throw new Error("Capital grant lines now add up; attach them as a split");
}

/**
 * Operating-statement lines for 2026–27, in $ million, before rounding.
 * For a department, grants already exclude money passed on to its own agencies,
 * so these parts add up to the agency row.
 */
const EXPENSE_PARTS: Record<string, { name: string; amount: number }[]> = {
  "Ministry of Health": [
    { name: "Employee related", amount: 23119.351 },
    { name: "Other operating", amount: 9544.69 },
    { name: "Grants and subsidies", amount: 2118.741 },
    { name: "Depreciation", amount: 1839.174 },
    { name: "Finance costs", amount: 129.458 },
  ],
  "Department of Education": [
    { name: "Employee related", amount: 15369.14 },
    { name: "Other operating", amount: 3169.638 },
    { name: "Grants and subsidies", amount: 5430.918 },
    { name: "Depreciation", amount: 1664.947 },
    { name: "Finance costs", amount: 15.881 },
    { name: "Other expenses", amount: 2.019 },
  ],
  "TAFE Commission": [
    { name: "Employee related", amount: 1644.087 },
    { name: "Other operating", amount: 444.462 },
    { name: "Depreciation", amount: 368.602 },
    { name: "Finance costs", amount: 1.448 },
  ],
  "NSW Childcare and Economic Opportunity Fund Board": [
    { name: "Employee related", amount: 14.941 },
    { name: "Personnel services", amount: 2.364 },
    { name: "Other operating", amount: 632.695 },
  ],
  "NSW Education Standards Authority": [
    { name: "Employee related", amount: 206.336 },
    { name: "Other operating", amount: 56.584 },
    { name: "Depreciation", amount: 4.286 },
  ],
  "Department of Communities and Justice": [
    { name: "Employee related", amount: 2716.064 },
    { name: "Other operating", amount: 1128.628 },
    { name: "Grants and subsidies", amount: 7845.451 },
    { name: "Depreciation", amount: 274.858 },
    { name: "Finance costs", amount: 5.62 },
    { name: "Other expenses", amount: 41.68 },
  ],
  "NSW Police Force": [
    { name: "Employee related", amount: 4560.478 },
    { name: "Other operating", amount: 705.82 },
    { name: "Grants and subsidies", amount: 9.164 },
    { name: "Depreciation", amount: 283.282 },
    { name: "Finance costs", amount: 23.815 },
  ],
  "Corrective Services NSW": [
    { name: "Employee related", amount: 1686.741 },
    { name: "Other operating", amount: 492.042 },
    { name: "Grants and subsidies", amount: 13.235 },
    { name: "Depreciation", amount: 238.163 },
    { name: "Finance costs", amount: 26.215 },
    { name: "Other expenses", amount: 0.179 },
  ],
  "Fire and Rescue NSW": [
    { name: "Employee related", amount: 936.021 },
    { name: "Other operating", amount: 187.921 },
    { name: "Depreciation", amount: 89.582 },
    { name: "Other expenses", amount: 0.28 },
  ],
  "Legal Aid Commission of New South Wales": [
    { name: "Employee related", amount: 259.238 },
    { name: "Other operating", amount: 238.127 },
    { name: "Grants and subsidies", amount: 130.601 },
    { name: "Depreciation", amount: 9.278 },
    { name: "Finance costs", amount: 0.011 },
    { name: "Other expenses", amount: 0.94 },
  ],
  "Treasury": [
    { name: "Employee related", amount: 162.371 },
    { name: "Other operating", amount: 55.01 },
    { name: "Grants and subsidies", amount: 2.346 },
    { name: "Depreciation", amount: 10.257 },
    { name: "Finance costs", amount: 0.068 },
  ],
  "Infrastructure NSW": [
    { name: "Employee related", amount: 43.087 },
    { name: "Other operating", amount: 237.125 },
    { name: "Grants and subsidies", amount: 18.812 },
    { name: "Depreciation", amount: 12.16 },
    { name: "Finance costs", amount: 22.492 },
  ],
  "Transport for NSW": [
    { name: "Employee related", amount: 2166.216 },
    { name: "Other operating", amount: 3919.185 },
    { name: "Grants and subsidies", amount: 6135.879 },
    { name: "Depreciation", amount: 4079.382 },
    { name: "Finance costs", amount: 104.763 },
    { name: "Other expenses", amount: 2180.339 },
  ],
  "Sydney Metro": [
    { name: "Personnel services", amount: 48.229 },
    { name: "Other operating", amount: 173.577 },
    { name: "Grants and subsidies", amount: 188.209 },
    { name: "Depreciation", amount: 593.685 },
    { name: "Finance costs", amount: 244.586 },
    { name: "Other expenses", amount: 241.06 },
  ],
  "Department of Climate Change, Energy, the Environment and Water": [
    { name: "Employee related", amount: 1161.362 },
    { name: "Other operating", amount: 974.068 },
    { name: "Grants and subsidies", amount: 2075.342 },
    { name: "Depreciation", amount: 218.098 },
    { name: "Finance costs", amount: 2.326 },
    { name: "Other expenses", amount: 10.555 },
  ],
  "Energy Corporation of New South Wales": [
    { name: "Employee related", amount: 55.255 },
    { name: "Other operating", amount: 59.801 },
    { name: "Grants and subsidies", amount: 63.733 },
    { name: "Depreciation", amount: 2.216 },
    { name: "Finance costs", amount: 44.577 },
  ],
  "Department of Customer Service": [
    { name: "Employee related", amount: 1237.327 },
    { name: "Other operating", amount: 528.148 },
    { name: "Grants and subsidies", amount: 110.605 },
    { name: "Depreciation", amount: 132.264 },
    { name: "Finance costs", amount: 19.627 },
    { name: "Other expenses", amount: 4.152 },
  ],
  "Service NSW": [
    { name: "Employee related", amount: 503.465 },
    { name: "Other operating", amount: 202.228 },
    { name: "Depreciation", amount: 43.986 },
    { name: "Finance costs", amount: 0.014 },
  ],
  "Department of Planning, Housing and Infrastructure": [
    { name: "Employee related", amount: 764.831 },
    { name: "Other operating", amount: 384.665 },
    { name: "Grants and subsidies", amount: 786.8 },
    { name: "Depreciation", amount: 46.957 },
    { name: "Finance costs", amount: 0.306 },
  ],
  "Property and Development NSW": [
    { name: "Personnel services", amount: 47.422 },
    { name: "Other operating", amount: 254.12 },
    { name: "Grants and subsidies", amount: 5.607 },
    { name: "Depreciation", amount: 441.22 },
    { name: "Finance costs", amount: 160.334 },
  ],
  "Western Parkland City Authority": [
    { name: "Personnel services", amount: 22.413 },
    { name: "Other operating", amount: 17.869 },
    { name: "Grants and subsidies", amount: 0.01 },
    { name: "Depreciation", amount: 19.162 },
    { name: "Finance costs", amount: 0.004 },
  ],
  "NSW Reconstruction Authority": [
    { name: "Employee related", amount: 83.393 },
    { name: "Other operating", amount: 48.497 },
    { name: "Grants and subsidies", amount: 1467.758 },
    { name: "Depreciation", amount: 31.326 },
    { name: "Finance costs", amount: 0.014 },
  ],
  "Premier’s Department": [
    { name: "Employee related", amount: 290.273 },
    { name: "Other operating", amount: 190.333 },
    { name: "Grants and subsidies", amount: 175.89 },
    { name: "Depreciation", amount: 16.362 },
    { name: "Finance costs", amount: 0.02 },
    { name: "Other expenses", amount: 0.102 },
  ],
  "Department of Primary Industries and Regional Development": [
    { name: "Employee related", amount: 577.794 },
    { name: "Other operating", amount: 464.487 },
    { name: "Grants and subsidies", amount: 631.741 },
    { name: "Depreciation", amount: 46.504 },
    { name: "Finance costs", amount: 0.16 },
    { name: "Other expenses", amount: 1.695 },
  ],
  "Local Land Services": [
    { name: "Employee related", amount: 148.257 },
    { name: "Other operating", amount: 75.116 },
    { name: "Grants and subsidies", amount: 23.835 },
    { name: "Depreciation", amount: 16.969 },
    { name: "Finance costs", amount: 0.322 },
  ],
  "New South Wales Rural Assistance Authority": [
    { name: "Personnel services", amount: 6.909 },
    { name: "Other operating", amount: 12.968 },
    { name: "Grants and subsidies", amount: 15.428 },
    { name: "Depreciation", amount: 0.006 },
    { name: "Finance costs", amount: 31.9 },
  ],
  "Department of Creative Industries, Tourism, Hospitality and Sport": [
    { name: "Employee related", amount: 178.658 },
    { name: "Other operating", amount: 106.664 },
    { name: "Grants and subsidies", amount: 385.902 },
    { name: "Depreciation", amount: 30.853 },
    { name: "Finance costs", amount: 0.006 },
  ],
  "Destination NSW": [
    { name: "Personnel services", amount: 37.014 },
    { name: "Other operating", amount: 264.762 },
    { name: "Grants and subsidies", amount: 8.45 },
    { name: "Depreciation", amount: 0.25 },
    { name: "Finance costs", amount: 0.002 },
  ],
  "Office of Sport": [
    { name: "Employee related", amount: 62.78 },
    { name: "Other operating", amount: 52.32 },
    { name: "Grants and subsidies", amount: 125.147 },
    { name: "Depreciation", amount: 10.913 },
    { name: "Finance costs", amount: 0.025 },
  ],
  "Art Gallery of New South Wales": [
    { name: "Employee related", amount: 50.008 },
    { name: "Other operating", amount: 50.273 },
    { name: "Depreciation", amount: 10.637 },
    { name: "Finance costs", amount: 0.083 },
  ],
  "Australian Museum": [
    { name: "Employee related", amount: 40.879 },
    { name: "Other operating", amount: 26.046 },
    { name: "Depreciation", amount: 12.646 },
    { name: "Finance costs", amount: 0.023 },
  ],
  "The Legislature": [
    { name: "Employee related", amount: 135.817 },
    { name: "Other operating", amount: 57.946 },
    { name: "Depreciation", amount: 26.475 },
    { name: "Finance costs", amount: 0.456 },
    { name: "Other expenses", amount: 59.678 },
  ],
  "Audit Office of New South Wales": [
    { name: "Employee related", amount: 64.071 },
    { name: "Other operating", amount: 27.92 },
    { name: "Depreciation", amount: 2.82 },
    { name: "Finance costs", amount: 0.123 },
  ],
  "Independent Pricing and Regulatory Tribunal": [
    { name: "Employee related", amount: 39.777 },
    { name: "Other operating", amount: 10.611 },
    { name: "Depreciation", amount: 0.18 },
  ],
  "Parliamentary Counsel's Office": [
    { name: "Employee related", amount: 11.589 },
    { name: "Personnel services", amount: 2.71 },
    { name: "Depreciation", amount: 0.367 },
    { name: "Finance costs", amount: 0.004 },
  ],
};

/** Round parts to one decimal so they add up to the published agency total. */
export function fitExpenseSplit(
  parent: number,
  parts: { name: string; amount: number }[]
): SpendNode[] {
  const rows = parts
    .filter((part) => part.amount >= 0.05)
    .map((part) => ({ name: part.name, expenses: roundMillions(part.amount) }));
  if (rows.length === 0) return [];
  const drift = roundMillions(parent - rows.reduce((sum, row) => sum + row.expenses, 0));
  let largest = 0;
  for (let i = 1; i < rows.length; i++) {
    if (rows[i].expenses > rows[largest].expenses) largest = i;
  }
  rows[largest] = {
    ...rows[largest],
    expenses: roundMillions(rows[largest].expenses + drift),
  };
  return rows;
}

for (const cluster of NSW_SPEND_CLUSTERS) {
  for (const line of cluster.lines) {
    const parts = EXPENSE_PARTS[line.name];
    if (!parts) continue;
    line.children = fitExpenseSplit(line.expenses, parts);
    const sum = roundMillions(line.children.reduce((total, child) => total + child.expenses, 0));
    if (sum !== line.expenses) {
      throw new Error(`${line.name} split ${sum} does not match ${line.expenses}`);
    }
  }
}
