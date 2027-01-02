export type CrewId = "martin" | "temo" | "fernando";
export type SalespersonId = "tommy" | "jason" | "ryan";

export type HoursTone = "green" | "amber" | "red";
export type ScheduleTone = "green" | "amber" | "red";
export type PaceTone = "green" | "amber" | "red";
export type CallbackTone = "green" | "amber" | "red";

export interface PeriodMetrics {
  actualHours: number;
  budgetHours: number;
  hoursTone: HoursTone;
  jobsOnTime: number;
  jobsScheduled: number;
  jobsPercent: number;
  jobsTone: ScheduleTone;
  savedManHours: number;
  paceLabel: string;
  paceTone: PaceTone;
  callbacks: number;
  callbackTone: CallbackTone;
  capacityHours: number;
  workingDays: number;
  utilizationPercent: number;
  utilizationTone: HoursTone;
  capacityLabel: string;
}

export interface CrewScore {
  id: CrewId;
  name: string;
  members: string;
  week: PeriodMetrics;
  month: PeriodMetrics;
}

export interface TeamSummary {
  actualHours: number;
  budgetHours: number;
  jobsOnTime: number;
  jobsScheduled: number;
  paceLabel: string;
  paceTone: PaceTone;
  callbacks: number;
  capacityHours: number;
  workingDays: number;
  utilizationPercent: number;
  capacityLabel: string;
}

export interface SalesBucket {
  amount: number;
  count: number;
}

export interface SalespersonScore {
  id: SalespersonId;
  name: string;
  badge?: string;
  week: SalesBucket;
  ytd: SalesBucket;
}

export interface SalesPayload {
  weekLabel: string;
  ytdLabel: string;
  salespeople: SalespersonScore[];
  invoicedWeek: SalesBucket;
  invoicedYtd: SalesBucket;
  teamWeek: SalesBucket;
  teamYtd: SalesBucket;
}

export interface ScoreboardPayload {
  mode: "live" | "sample" | "empty";
  statusLabel: string;
  generatedAt: string;
  timezone: "America/New_York";
  weekLabel: string;
  monthLabel: string;
  crews: CrewScore[];
  teamWeek: TeamSummary;
  teamMonth: TeamSummary;
  sales: SalesPayload;
}

export interface JobHours {
  jobId: string;
  budgetHours: number;
  actualHours: number;
}
