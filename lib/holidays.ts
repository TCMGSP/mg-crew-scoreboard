import { addDays, weekdayIndexMondayFirst } from "./dates";

const LISTED_HOLIDAYS: Record<number, string[]> = {
  2026: [
    "2026-01-01",
    "2026-05-25",
    "2026-07-03",
    "2026-09-07",
    "2026-11-26",
    "2026-11-27",
    "2026-12-24",
    "2026-12-25",
  ],
  2027: [
    "2027-01-01",
    "2027-05-31",
    "2027-07-05",
    "2027-09-06",
    "2027-11-25",
    "2027-11-26",
    "2027-12-24",
    "2027-12-27",
  ],
};

function iso(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function weekdaySundayZero(isoDate: string): number {
  const [y, m, d] = isoDate.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function observedHoliday(isoDate: string): string {
  const weekday = weekdaySundayZero(isoDate);
  if (weekday === 6) return addDays(isoDate, -1);
  if (weekday === 0) return addDays(isoDate, 1);
  return isoDate;
}

function nthWeekday(year: number, month: number, weekday: number, nth: number): string {
  let count = 0;
  for (let day = 1; day <= 31; day += 1) {
    const date = iso(year, month, day);
    if (date.slice(0, 7) !== `${year}-${String(month).padStart(2, "0")}`) break;
    if (weekdaySundayZero(date) === weekday) {
      count += 1;
      if (count === nth) return date;
    }
  }
  throw new Error(`Could not find weekday ${weekday} #${nth} in ${year}-${month}`);
}

function lastWeekday(year: number, month: number, weekday: number): string {
  for (let day = 31; day >= 1; day -= 1) {
    const date = iso(year, month, day);
    if (date.slice(0, 7) !== `${year}-${String(month).padStart(2, "0")}`) continue;
    if (weekdaySundayZero(date) === weekday) return date;
  }
  throw new Error(`Could not find last weekday ${weekday} in ${year}-${month}`);
}

export function companyHolidaysForYear(year: number): string[] {
  if (LISTED_HOLIDAYS[year]) return [...LISTED_HOLIDAYS[year]];
  const thanksgiving = nthWeekday(year, 11, 4, 4);
  const raw = [
    observedHoliday(iso(year, 1, 1)),
    lastWeekday(year, 5, 1),
    observedHoliday(iso(year, 7, 4)),
    nthWeekday(year, 9, 1, 1),
    thanksgiving,
    addDays(thanksgiving, 1),
    observedHoliday(iso(year, 12, 24)),
    observedHoliday(iso(year, 12, 25)),
  ];
  const used = new Set<string>();
  return raw.map((date) => {
    let cursor = date;
    while (used.has(cursor) || isWeekend(cursor)) {
      cursor = addDays(cursor, 1);
    }
    used.add(cursor);
    return cursor;
  });
}

const holidayCache = new Map<number, Set<string>>();

function holidaysAround(year: number): Set<string> {
  const cached = holidayCache.get(year);
  if (cached) return cached;
  const set = new Set<string>([
    ...companyHolidaysForYear(year - 1),
    ...companyHolidaysForYear(year),
    ...companyHolidaysForYear(year + 1),
  ]);
  holidayCache.set(year, set);
  return set;
}

export function isWeekend(isoDate: string): boolean {
  return weekdayIndexMondayFirst(isoDate) >= 5;
}

export function isCompanyHoliday(isoDate: string): boolean {
  const year = Number(isoDate.slice(0, 4));
  return holidaysAround(year).has(isoDate);
}

export function isWorkingDay(isoDate: string): boolean {
  return !isWeekend(isoDate) && !isCompanyHoliday(isoDate);
}

export function workingDaysInRange(start: string, end: string): number {
  if (start > end) return 0;
  let count = 0;
  let cursor = start;
  while (cursor <= end) {
    if (isWorkingDay(cursor)) count += 1;
    cursor = addDays(cursor, 1);
  }
  return count;
}

export const CREW_SIZE = 3;
export const HOURS_PER_PERSON_DAY = 8;
export const CREW_HOURS_PER_WORKING_DAY = CREW_SIZE * HOURS_PER_PERSON_DAY;

export function crewCapacityHours(workingDays: number): number {
  return workingDays * CREW_HOURS_PER_WORKING_DAY;
}
