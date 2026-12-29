import type {
  CallbackTone,
  CrewId,
  CrewScore,
  HoursTone,
  JobHours,
  PaceTone,
  PeriodMetrics,
  ScheduleTone,
  TeamSummary,
} from "./types";
import { CREWS } from "./crews";

export function roundHours(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(value);
}

export function savedManHours(budgetHours: number, actualHours: number): number {
  return Math.max(0, Math.floor((budgetHours - actualHours) / 8) * 8);
}

export function hoursTone(actualHours: number, budgetHours: number): HoursTone {
  if (budgetHours <= 0) return actualHours > 0 ? "red" : "green";
  if (actualHours > budgetHours) return "red";
  if (actualHours >= budgetHours * 0.95) return "amber";
  return "green";
}

export function scheduleTone(percent: number, scheduled: number): ScheduleTone {
  if (scheduled === 0) return "green";
  if (percent >= 100) return "green";
  if (percent >= 80) return "amber";
  return "red";
}

export function callbackTone(count: number): CallbackTone {
  if (count <= 0) return "green";
  if (count === 1) return "amber";
  return "red";
}

export function paceFromHours(
  actualHours: number,
  budgetHours: number,
  savedHours: number,
): { label: string; tone: PaceTone } {
  if (budgetHours > 0 && actualHours > budgetHours) {
    return { label: "Over Budget", tone: "red" };
  }
  const days = Math.floor(savedHours / 8);
  if (days >= 3) return { label: "On Pace · 3+ Days Saved", tone: "green" };
  if (days === 2) return { label: "On Pace · 2-Day Tier", tone: "green" };
  if (days === 1) return { label: "On Pace · 1-Day Tier", tone: "green" };
  return { label: "On Budget (Hourly)", tone: "amber" };
}

export function jobsPercent(onTime: number, scheduled: number): number {
  if (scheduled <= 0) return 100;
  return Math.round((onTime / scheduled) * 100);
}

export function utilizationTone(actualHours: number, capacityHours: number): HoursTone {
  if (capacityHours <= 0) return actualHours > 0 ? "red" : "green";
  if (actualHours > capacityHours) return "red";
  if (actualHours >= capacityHours * 0.8) return "green";
  return "amber";
}

export function utilizationPercent(actualHours: number, capacityHours: number): number {
  if (capacityHours <= 0) return actualHours > 0 ? 100 : 0;
  return Math.round((actualHours / capacityHours) * 100);
}

export function buildPeriodMetrics(input: {
  jobs: JobHours[];
  jobsOnTime: number;
  jobsScheduled: number;
  callbacks: number;
  capacityHours?: number;
  workingDays?: number;
  capacityLabel?: string;
}): PeriodMetrics {
  const budgetHours = roundHours(
    input.jobs.reduce((sum, job) => sum + job.budgetHours, 0),
  );
  const actualHours = roundHours(
    input.jobs.reduce((sum, job) => sum + job.actualHours, 0),
  );
  const saved = input.jobs.reduce(
    (sum, job) => sum + savedManHours(job.budgetHours, job.actualHours),
    0,
  );
  const pace = paceFromHours(actualHours, budgetHours, saved);
  const percent = jobsPercent(input.jobsOnTime, input.jobsScheduled);
  return {
    actualHours,
    budgetHours,
    hoursTone: hoursTone(actualHours, budgetHours),
    jobsOnTime: input.jobsOnTime,
    jobsScheduled: input.jobsScheduled,
    jobsPercent: percent,
    jobsTone: scheduleTone(percent, input.jobsScheduled),
    savedManHours: saved,
    paceLabel: pace.label,
    paceTone: pace.tone,
    callbacks: input.callbacks,
    callbackTone: callbackTone(input.callbacks),
    capacityHours: input.capacityHours ?? 0,
    workingDays: input.workingDays ?? 0,
    utilizationPercent: utilizationPercent(actualHours, input.capacityHours ?? 0),
    utilizationTone: utilizationTone(actualHours, input.capacityHours ?? 0),
    capacityLabel: input.capacityLabel ?? "",
  };
}

export function emptyPeriod(): PeriodMetrics {
  return buildPeriodMetrics({
    jobs: [],
    jobsOnTime: 0,
    jobsScheduled: 0,
    callbacks: 0,
  });
}

export function summarizeTeam(crews: CrewScore[], period: "week" | "month"): TeamSummary {
  const actualHours = crews.reduce((sum, crew) => sum + crew[period].actualHours, 0);
  const budgetHours = crews.reduce((sum, crew) => sum + crew[period].budgetHours, 0);
  const jobsOnTime = crews.reduce((sum, crew) => sum + crew[period].jobsOnTime, 0);
  const jobsScheduled = crews.reduce((sum, crew) => sum + crew[period].jobsScheduled, 0);
  const callbacks = crews.reduce((sum, crew) => sum + crew[period].callbacks, 0);
  const capacityHours = crews.reduce((sum, crew) => sum + crew[period].capacityHours, 0);
  const workingDays = crews[0]?.[period].workingDays ?? 0;
  const capacityLabel = crews[0]?.[period].capacityLabel ?? "";
  const saved = savedManHours(budgetHours, actualHours);
  const pace = paceFromHours(actualHours, budgetHours, saved);
  return {
    actualHours,
    budgetHours,
    jobsOnTime,
    jobsScheduled,
    paceLabel: pace.label,
    paceTone: pace.tone,
    callbacks,
    capacityHours,
    workingDays,
    utilizationPercent: utilizationPercent(actualHours, capacityHours),
    capacityLabel,
  };
}

export function emptyCrews(): CrewScore[] {
  return CREWS.map((crew) => ({
    id: crew.id,
    name: crew.name,
    members: crew.members,
    week: emptyPeriod(),
    month: emptyPeriod(),
  }));
}

export function isTaskOnSchedule(input: {
  progress: number | null | undefined;
  endDate: string | null | undefined;
  today: string;
}): boolean {
  const progress = input.progress ?? 0;
  if (progress >= 1) return true;
  if (input.endDate && input.endDate >= input.today) return true;
  return false;
}

export type CrewJobMap = Record<CrewId, Set<string>>;
