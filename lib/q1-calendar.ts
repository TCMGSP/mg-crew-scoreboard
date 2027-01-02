import { addDays, etDateString } from "./dates";

export interface ScorecardWeek {
  index: number;
  start: string;
  end: string;
  label: string;
}

export const Q1_2027_WEEK1_START = "2027-01-04";
export const Q1_2027_WEEK_COUNT = 13;

export function q1Weeks(): ScorecardWeek[] {
  return Array.from({ length: Q1_2027_WEEK_COUNT }, (_, index) => {
    const start = addDays(Q1_2027_WEEK1_START, index * 7);
    const end = addDays(start, 6);
    return {
      index: index + 1,
      start,
      end,
      label: formatWeekRangeLabel(start, end),
    };
  });
}

export function q1HasStarted(date = new Date()): boolean {
  return etDateString(date) >= Q1_2027_WEEK1_START;
}

export function currentScorecardWeek(date = new Date()): ScorecardWeek {
  const today = etDateString(date);
  const weeks = q1Weeks();
  if (today < weeks[0].start) return weeks[0];
  const match = weeks.find((week) => today >= week.start && today <= week.end);
  if (match) return match;
  return weeks[weeks.length - 1];
}

export function q1ToDateRange(date = new Date()): {
  start: string;
  end: string;
  weeksElapsed: number;
  started: boolean;
} {
  const today = etDateString(date);
  const weeks = q1Weeks();
  const start = weeks[0].start;
  if (today < start) {
    return { start, end: today, weeksElapsed: 0, started: false };
  }
  const elapsed = weeks.filter((week) => week.start <= today).length;
  const end = today > weeks[weeks.length - 1].end ? weeks[weeks.length - 1].end : today;
  return { start, end, weeksElapsed: Math.max(1, elapsed), started: true };
}

export function formatShort(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

export function formatWeekRangeLabel(start: string, end: string): string {
  const startMonth = start.slice(0, 7);
  const endMonth = end.slice(0, 7);
  if (startMonth === endMonth) {
    return `${formatShort(start)}–${Number(end.slice(8, 10))}`;
  }
  return `${formatShort(start)} – ${formatShort(end)}`;
}

export function formatWeekEndingLabel(start: string, end: string): string {
  return formatWeekRangeLabel(start, end);
}

export function currentWeekDisplayLabel(date = new Date()): string {
  const week = currentScorecardWeek(date);
  const range = formatWeekRangeLabel(week.start, week.end);
  if (!q1HasStarted(date)) {
    return `Upcoming · ${range}`;
  }
  return range;
}

export function currentQtdDisplayLabel(date = new Date()): string {
  const qtd = q1ToDateRange(date);
  if (!qtd.started) return "Starts Mon Jan 4";
  return `Q1 to date · ${qtd.weeksElapsed} week${qtd.weeksElapsed === 1 ? "" : "s"}`;
}
