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

export type SpendLine = {
  name: string;
  /** 2026–27 budget expenses, $ million. */
  expenses: number;
  /** 2026–27 budget capital expenditure, $ million. Null when the paper has no figure. */
  capital: number | null;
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
