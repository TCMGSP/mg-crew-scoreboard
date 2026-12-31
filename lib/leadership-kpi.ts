import type { KpiThreshold } from "./kpi";

export const LEADERSHIP_THRESHOLDS: KpiThreshold[] = [
  { id: "cashRunway", section: "Finance", name: "Cash Runway (days)", betterIf: "higher", greenAt: 90, redAt: 45, format: "days", weeklyTarget: 90 },
  { id: "arOver30", section: "Finance", name: "AR – % Over 30 Days", betterIf: "lower", greenAt: 0.1, redAt: 0.2, format: "percent", weeklyTarget: 0.1 },
  { id: "gmActual", section: "Finance", name: "Gross Margin % – Actual", betterIf: "higher", greenAt: 0.42, redAt: null, format: "percent", weeklyTarget: 0.42 },
  { id: "netMargin", section: "Finance", name: "Net Profit Margin", betterIf: "higher", greenAt: 0.15, redAt: 0.1, format: "percent", weeklyTarget: 0.15 },
];

export const GROSS_MARGIN_TARGET = 0.42;
