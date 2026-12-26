import { addDays } from "./dates";

export interface BudgetCostItem {
  quantity?: number | null;
  unitName?: string | null;
  documentName?: string | null;
  jobId?: string | null;
}

export interface ScheduleTask {
  jobId: string;
  startDate?: string | null;
  endDate?: string | null;
}

export function isLaborHourUnit(unitName: string | null | undefined): boolean {
  if (!unitName) return true;
  return /^(hr|hrs|hour|hours)$/i.test(unitName.trim());
}

export function isChangeOrder(documentName: string | null | undefined): boolean {
  return /change\s*order/i.test(documentName ?? "");
}

export function laborBudgetHours(items: BudgetCostItem[]): Map<string, number> {
  const budgets = new Map<string, number>();
  for (const item of items) {
    if (!item.jobId) continue;
    if (!isLaborHourUnit(item.unitName)) continue;
    if (isChangeOrder(item.documentName)) continue;
    budgets.set(item.jobId, (budgets.get(item.jobId) ?? 0) + (item.quantity ?? 0));
  }
  for (const [jobId, hours] of budgets) {
    budgets.set(jobId, Math.max(0, hours));
  }
  return budgets;
}

function taskRange(task: ScheduleTask): { start: string; end: string } | null {
  if (!task.startDate && !task.endDate) return null;
  const start = task.startDate || task.endDate!;
  const end = task.endDate || task.startDate!;
  return start <= end ? { start, end } : { start: end, end: start };
}

function addRangeDays(days: Set<string>, start: string, end: string) {
  let cursor = start;
  while (cursor <= end) {
    days.add(cursor);
    cursor = addDays(cursor, 1);
    if (days.size > 4000) break;
  }
}

export function scheduledDays(
  tasks: ScheduleTask[],
  period?: { start: string; end: string },
): number {
  const days = new Set<string>();
  for (const task of tasks) {
    const range = taskRange(task);
    if (!range) continue;
    const start = period ? (range.start > period.start ? range.start : period.start) : range.start;
    const end = period ? (range.end < period.end ? range.end : period.end) : range.end;
    if (start <= end) addRangeDays(days, start, end);
  }
  return days.size;
}

export function periodBudgetHours(
  fullBudgetHours: number,
  tasks: ScheduleTask[],
  period: { start: string; end: string },
): number {
  if (fullBudgetHours <= 0) return 0;
  const totalDays = scheduledDays(tasks);
  const periodDays = scheduledDays(tasks, period);
  if (totalDays <= 0) return fullBudgetHours;
  if (periodDays <= 0) return 0;
  if (periodDays >= totalDays) return fullBudgetHours;
  return fullBudgetHours * (periodDays / totalDays);
}
