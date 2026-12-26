import { CREWS } from "./crews";
import {
  currentWeekRange,
  formatMonthLabel,
  formatWeekLabel,
  formatYtdLabel,
  monthToDateRange,
  yearToDateRange,
} from "./dates";
import { buildPeriodMetrics, summarizeTeam } from "./metrics";
import { SALESPEOPLE } from "./salespeople";
import type { CrewScore, SalesPayload, ScoreboardPayload } from "./types";

function period(
  actualHours: number,
  budgetHours: number,
  jobsOnTime: number,
  jobsScheduled: number,
  callbacks: number,
) {
  return buildPeriodMetrics({
    jobs: [{ jobId: "sample", budgetHours, actualHours }],
    jobsOnTime,
    jobsScheduled,
    callbacks,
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
    amountLabel: "Pre-tax",
    salespeople,
    invoicedWeek: { amount: 86420, count: 5 },
    invoicedYtd: { amount: 3214900, count: 312 },
    teamWeek: { amount: 92400, count: 6 },
    teamYtd: { amount: 3255800, count: 189 },
  };
}

export function buildSampleScoreboard(now = new Date()): ScoreboardPayload {
  const week = currentWeekRange(now);
  const month = monthToDateRange(now);

  const crews: CrewScore[] = [
    {
      id: "martin",
      name: CREWS[0].name,
      members: CREWS[0].members,
      week: period(58, 72, 2, 2, 0),
      month: period(246, 288, 8, 9, 0),
    },
    {
      id: "temo",
      name: CREWS[1].name,
      members: CREWS[1].members,
      week: period(71, 68, 2, 3, 1),
      month: period(262, 280, 10, 11, 1),
    },
    {
      id: "fernando",
      name: CREWS[2].name,
      members: CREWS[2].members,
      week: period(48, 64, 3, 3, 0),
      month: period(231, 272, 9, 9, 0),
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
