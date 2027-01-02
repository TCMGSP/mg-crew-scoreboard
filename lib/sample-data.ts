import { CREWS } from "./crews";
import {
  currentWeekRange,
  formatMonthLabel,
  formatWeekLabel,
  formatYtdLabel,
  monthToDateRange,
  yearToDateRange,
} from "./dates";
import { crewCapacityHours, workingDaysInRange } from "./holidays";
import { buildPeriodMetrics, summarizeTeam } from "./metrics";
import { SALESPEOPLE } from "./salespeople";
import type { CrewScore, SalesPayload, ScoreboardPayload } from "./types";

function period(
  actualHours: number,
  budgetHours: number,
  jobsOnTime: number,
  jobsScheduled: number,
  callbacks: number,
  capacityHours: number,
  workingDays: number,
  capacityLabel: string,
) {
  return buildPeriodMetrics({
    jobs: [{ jobId: "sample", budgetHours, actualHours }],
    jobsOnTime,
    jobsScheduled,
    callbacks,
    capacityHours,
    workingDays,
    capacityLabel,
  });
}

export function buildSampleSales(now = new Date()): SalesPayload {
  const week = currentWeekRange(now);
  const ytd = yearToDateRange(now);
  const salespeople = [
    {
      id: SALESPEOPLE[0].id,
      name: SALESPEOPLE[0].name,
      week: { amount: 48250, count: 3 },
      ytd: { amount: 1842600, count: 96 },
    },
    {
      id: SALESPEOPLE[1].id,
      name: SALESPEOPLE[1].name,
      week: { amount: 31400, count: 2 },
      ytd: { amount: 1126800, count: 71 },
    },
    {
      id: SALESPEOPLE[2].id,
      name: SALESPEOPLE[2].name,
      badge: SALESPEOPLE[2].badge,
      week: { amount: 12750, count: 1 },
      ytd: { amount: 286400, count: 22 },
    },
  ];

  return {
    weekLabel: formatWeekLabel(week.start, week.end),
    ytdLabel: formatYtdLabel(ytd.start, ytd.end),
    salespeople,
    invoicedWeek: { amount: 86420, count: 5 },
    invoicedYtd: { amount: 3214900, count: 312 },
    teamWeek: { amount: 92400, count: 6 },
    teamYtd: { amount: 3255800, count: 189 },
  };
}

export function buildEmptyScoreboard(now = new Date()): ScoreboardPayload {
  const sample = buildSampleScoreboard(now);
  const zero = { amount: 0, count: 0 };
  return {
    ...sample,
    mode: "empty",
    statusLabel: "No data yet",
    sales: {
      ...sample.sales,
      salespeople: sample.sales.salespeople.map((person) => ({
        ...person,
        week: zero,
        ytd: zero,
      })),
      invoicedWeek: zero,
      invoicedYtd: zero,
      teamWeek: zero,
      teamYtd: zero,
    },
  };
}

export function buildSampleScoreboard(now = new Date()): ScoreboardPayload {
  const week = currentWeekRange(now);
  const month = monthToDateRange(now);
  const weekWorkingDays = workingDaysInRange(week.start, week.end);
  const monthWorkingDays = workingDaysInRange(month.start, month.end);
  const weekCapacity = crewCapacityHours(weekWorkingDays);
  const monthCapacity = crewCapacityHours(monthWorkingDays);
  const weekCapacityLabel = `Full week · ${weekWorkingDays} working days`;
  const monthCapacityLabel = `Working days elapsed · ${monthWorkingDays} days`;

  const crews: CrewScore[] = [
    {
      id: "martin",
      name: CREWS[0].name,
      members: CREWS[0].members,
      week: period(58, 72, 2, 2, 0, weekCapacity, weekWorkingDays, weekCapacityLabel),
      month: period(246, 288, 8, 9, 0, monthCapacity, monthWorkingDays, monthCapacityLabel),
    },
    {
      id: "temo",
      name: CREWS[1].name,
      members: CREWS[1].members,
      week: period(71, 68, 2, 3, 1, weekCapacity, weekWorkingDays, weekCapacityLabel),
      month: period(262, 280, 10, 11, 1, monthCapacity, monthWorkingDays, monthCapacityLabel),
    },
    {
      id: "fernando",
      name: CREWS[2].name,
      members: CREWS[2].members,
      week: period(48, 64, 3, 3, 0, weekCapacity, weekWorkingDays, weekCapacityLabel),
      month: period(231, 272, 9, 9, 0, monthCapacity, monthWorkingDays, monthCapacityLabel),
    },
  ];

  return {
    mode: "sample",
    statusLabel: "Sample Data — Add JOBTREAD_GRANT_KEY for Live JobTread",
    generatedAt: now.toISOString(),
    timezone: "America/New_York",
    weekLabel: formatWeekLabel(week.start, week.end),
    monthLabel: formatMonthLabel(month.start),
    crews,
    teamWeek: summarizeTeam(crews, "week"),
    teamMonth: summarizeTeam(crews, "month"),
    sales: buildSampleSales(now),
  };
}
