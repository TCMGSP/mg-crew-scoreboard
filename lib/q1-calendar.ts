import { addDays, etDateString, weekdayIndexMondayFirst } from "./dates";

export interface ScorecardWeek {
  index: number;
  start: string;
  end: string;
  label: string;
}

export const Q1_2027_WEEK_ENDINGS = [
  "2027-01-01",
  "2027-01-08",
  "2027-01-15",
  "2027-01-22",
  "2027-01-29",
  "2027-02-05",
  "2027-02-12",
  "2027-02-19",
  "2027-02-26",
  "2027-03-05",
  "2027-03-12",
  "2027-03-19",
  "2027-03-26",
] as const;

export function fridayWeekEnding(date = new Date()): string {
  const today = etDateString(date);
  const mondayFirst = weekdayIndexMondayFirst(today);
  // Scorecard weeks run Saturday–Friday. Friday itself is the week-ending date.
  const daysUntilFriday = (4 - mondayFirst + 7) % 7;
  return addDays(today, daysUntilFriday);
}

export function weekRangeForEnding(weekEnding: string): { start: string; end: string } {
  return { start: addDays(weekEnding, -6), end: weekEnding };
}

export function q1Weeks(): ScorecardWeek[] {
  return Q1_2027_WEEK_ENDINGS.map((end, index) => {
    const range = weekRangeForEnding(end);
    return {
      index: index + 1,
      start: range.start,
      end: range.end,
      label: `W.E. ${formatShort(end)}`,
    };
  });
}

export function currentScorecardWeek(date = new Date()): ScorecardWeek {
  const ending = fridayWeekEnding(date);
  const weeks = q1Weeks();
  const match = weeks.find((week) => week.end === ending);
  if (match) return match;
  const range = weekRangeForEnding(ending);
  return {
    index: 0,
    start: range.start,
    end: range.end,
    label: `W.E. ${formatShort(ending)}`,
  };
}

export function q1ToDateRange(date = new Date()): { start: string; end: string; weeksElapsed: number } {
  const today = etDateString(date);
  const weeks = q1Weeks();
  const start = weeks[0].start;
  if (today < start) {
    return { start, end: today, weeksElapsed: 0 };
  }
  const elapsed = weeks.filter((week) => week.start <= today).length;
  const end = today > weeks[weeks.length - 1].end ? weeks[weeks.length - 1].end : today;
  return { start, end, weeksElapsed: Math.max(1, elapsed) };
}

export function formatShort(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

export function formatWeekEndingLabel(start: string, end: string): string {
  return `${formatShort(start)} – ${formatShort(end)}`;
}
