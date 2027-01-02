import type { BetterIf, KpiFormat, KpiThreshold, Stoplight } from "./kpi";

export type DataMode = "live" | "sample" | "mixed" | "empty";
export type MetricSource = "live" | "workbook" | "sample" | "missing";

export interface KpiCard {
  id: string;
  section: string;
  name: string;
  format: KpiFormat;
  betterIf: BetterIf;
  weekValue: number | null;
  qtdValue: number | null;
  weekTarget: number | null;
  qtdTarget: number | null;
  weekTone: Stoplight;
  qtdTone: Stoplight;
  weekGauge: number;
  qtdGauge: number;
  source: MetricSource;
  helper?: string;
}

export interface CrewOpsScore {
  id: string;
  name: string;
  members: string;
  sfLaid: number | null;
  hoursPct: number | null;
  hoursActual: number | null;
  hoursBudget: number | null;
  callbacks: number | null;
  jobsScheduled: number | null;
  jobsOnTime: number | null;
  sfTone: Stoplight;
  hoursTone: Stoplight;
  callbackTone: Stoplight;
}

export interface PaceWeekPoint {
  index: number;
  label: string;
  productionBilled: number | null;
  depositBilled: number | null;
  turfLaid: number | null;
  productionTone: Stoplight;
}

export interface PublicQ1Payload {
  mode: DataMode;
  statusLabel: string;
  generatedAt: string;
  timezone: "America/New_York";
  weekLabel: string;
  weekEnding: string;
  qtdLabel: string;
  weeksElapsed: number;
  salesMix: { commercial: number; residential: number };
  annualPace: number;
  cards: KpiCard[];
  crews: CrewOpsScore[];
  pace: {
    weeks: PaceWeekPoint[];
    quarterlyTarget: number;
    weeklyProductionTarget: number;
    weeklyDepositTarget: number;
    weeklyTurfTarget: number;
    cumulativeProduction: number | null;
    cumulativeTargetToDate: number | null;
    pacePercent: number | null;
    paceTone: Stoplight;
    depositWeek: number | null;
    depositTone: Stoplight;
    turfWeek: number | null;
    turfTone: Stoplight;
    emptyLabel: string | null;
  };
  sources: {
    leads: MetricSource;
    sales: MetricSource;
    operations: MetricSource;
    billing: MetricSource;
  };
}

export interface WeeklyScorecardRow {
  id: string;
  section: string;
  name: string;
  format: KpiFormat;
  values: Array<number | null>;
  qtd: number | null;
  tone: Stoplight;
}

export interface CashForecastWeek {
  weekEnding: string;
  startingCash: number | null;
  cashIn: number | null;
  cashOut: number | null;
  netCash: number | null;
  endingCash: number | null;
  runwayDays: number | null;
}

export interface LeadershipPayload {
  mode: DataMode;
  statusLabel: string;
  generatedAt: string;
  unlockedPreview: boolean;
  lockBanner: string | null;
  storageNote: string | null;
  uploadEnabled: boolean;
  cashOnHand: number | null;
  avgDailyExpense: number | null;
  cashRunwayDays: number | null;
  cashRunwayTone: Stoplight;
  forecast: {
    week1Ending: string;
    weeks: CashForecastWeek[];
    lines: Array<{ label: string; values: Array<number | null> }>;
  };
  margins: {
    estimatedGm: number | null;
    actualGm: number | null;
    variancePts: number | null;
    gmTone: Stoplight;
    planTarget: number;
    netProfitMargin: number | null;
    netTone: Stoplight;
    jobsCompleted: number;
  };
  ar: {
    current: number | null;
    d31: number | null;
    d61: number | null;
    d90: number | null;
    total: number | null;
    over30Pct: number | null;
    over30Tone: Stoplight;
    dso: number | null;
  };
  weeks: Array<{ index: number; ending: string; label: string }>;
  scorecard: WeeklyScorecardRow[];
  publicCards: KpiCard[];
  thresholds: KpiThreshold[];
}

export const PUBLIC_FORBIDDEN_KEYS = [
  "cashOnHand",
  "avgDailyExpense",
  "cashRunway",
  "payroll",
  "wages",
  "bonusPayout",
  "grossMargin",
  "netProfit",
  "arCustomer",
  "customerName",
] as const;
