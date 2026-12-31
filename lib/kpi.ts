export type Stoplight = "green" | "yellow" | "red" | "neutral";
export type BetterIf = "higher" | "lower" | "info";
export type KpiFormat = "number" | "money" | "percent" | "days" | "sf";

export interface KpiThreshold {
  id: string;
  section: string;
  name: string;
  betterIf: BetterIf;
  greenAt: number | null;
  redAt: number | null;
  format: KpiFormat;
  weeklyTarget: number | null;
}

export const DEFAULT_THRESHOLDS: KpiThreshold[] = [
  { id: "weeklyLeads", section: "Marketing", name: "Weekly Leads", betterIf: "higher", greenAt: 15, redAt: 7, format: "number", weeklyTarget: 15 },
  { id: "sfSold", section: "Sales", name: "SF of Turf Sold", betterIf: "higher", greenAt: 10000, redAt: 6250, format: "sf", weeklyTarget: 10000 },
  { id: "resWon", section: "Sales", name: "Residential $ Won", betterIf: "higher", greenAt: 19385, redAt: 12116, format: "money", weeklyTarget: 19385 },
  { id: "resSent", section: "Sales", name: "Residential Proposals Sent", betterIf: "higher", greenAt: 8, redAt: 4, format: "number", weeklyTarget: 8 },
  { id: "resWonCount", section: "Sales", name: "Residential Proposals Won", betterIf: "higher", greenAt: 2, redAt: 1, format: "number", weeklyTarget: 2 },
  { id: "commWon", section: "Sales", name: "Commercial Total $ Won", betterIf: "higher", greenAt: 61385, redAt: 35414, format: "money", weeklyTarget: 61385 },
  { id: "commSent", section: "Sales", name: "Commercial Proposals Sent", betterIf: "higher", greenAt: 10, redAt: null, format: "number", weeklyTarget: 10 },
  { id: "commWonCount", section: "Sales", name: "Commercial Proposals Won", betterIf: "higher", greenAt: 1, redAt: null, format: "number", weeklyTarget: 1 },
  { id: "sfLaid", section: "Operations", name: "SF of Turf Laid – Total", betterIf: "higher", greenAt: 8000, redAt: 6750, format: "sf", weeklyTarget: 8000 },
  { id: "hoursPct", section: "Operations", name: "Crew Hours – Actual % of Budget", betterIf: "lower", greenAt: 1, redAt: null, format: "percent", weeklyTarget: 1 },
  { id: "callbacks", section: "Operations", name: "Returns to Job / Callbacks", betterIf: "lower", greenAt: 3, redAt: 6, format: "number", weeklyTarget: 3 },
  { id: "productionBilled", section: "Finance", name: "Production Revenue Billed", betterIf: "higher", greenAt: 83200, redAt: 69000, format: "money", weeklyTarget: 83200 },
  { id: "depositBilled", section: "Finance", name: "Deposit Revenue Billed", betterIf: "higher", greenAt: 18800, redAt: 12500, format: "money", weeklyTarget: 18800 },
  { id: "collected", section: "Finance", name: "Revenue Collected", betterIf: "higher", greenAt: 85000, redAt: 69000, format: "money", weeklyTarget: 85000 },
  { id: "cashRunway", section: "Finance", name: "Cash Runway (days)", betterIf: "higher", greenAt: 90, redAt: 45, format: "days", weeklyTarget: 90 },
  { id: "arOver30", section: "Finance", name: "AR – % Over 30 Days", betterIf: "lower", greenAt: 0.1, redAt: 0.2, format: "percent", weeklyTarget: 0.1 },
  { id: "gmActual", section: "Finance", name: "Gross Margin % – Actual", betterIf: "higher", greenAt: 0.45, redAt: null, format: "percent", weeklyTarget: 0.45 },
  { id: "netMargin", section: "Finance", name: "Net Profit Margin", betterIf: "higher", greenAt: 0.15, redAt: 0.1, format: "percent", weeklyTarget: 0.15 },
];

export function thresholdById(
  thresholds: KpiThreshold[],
  id: string,
): KpiThreshold {
  return thresholds.find((item) => item.id === id) ?? DEFAULT_THRESHOLDS.find((item) => item.id === id)!;
}

export function stoplightFor(value: number | null, threshold: KpiThreshold): Stoplight {
  if (value == null || !Number.isFinite(value) || threshold.betterIf === "info") return "neutral";
  if (threshold.betterIf === "higher") {
    if (threshold.greenAt != null && value >= threshold.greenAt) return "green";
    if (threshold.redAt != null && value < threshold.redAt) return "red";
    return "yellow";
  }
  if (threshold.greenAt != null && value <= threshold.greenAt) return "green";
  if (threshold.redAt != null && value > threshold.redAt) return "red";
  return "yellow";
}

export function paceTarget(threshold: KpiThreshold, weeksElapsed: number): number | null {
  if (threshold.weeklyTarget == null) return null;
  if (threshold.format === "percent") return threshold.weeklyTarget;
  return threshold.weeklyTarget * Math.max(1, weeksElapsed);
}

export function gaugePercent(value: number | null, target: number | null, betterIf: BetterIf): number {
  if (value == null || target == null || target === 0) return 0;
  if (betterIf === "lower") {
    if (value <= 0) return 100;
    return Math.max(0, Math.min(100, (target / value) * 100));
  }
  return Math.max(0, Math.min(100, (value / target) * 100));
}

export function formatKpi(value: number | null, format: KpiFormat): string {
  if (value == null || !Number.isFinite(value)) return "—";
  if (format === "money") {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    }).format(Math.round(value));
  }
  if (format === "percent") return `${Math.round(value * 1000) / 10}%`;
  if (format === "sf") return `${Math.round(value).toLocaleString("en-US")} SF`;
  if (format === "days") return `${Math.round(value)} days`;
  return Math.round(value).toLocaleString("en-US");
}
