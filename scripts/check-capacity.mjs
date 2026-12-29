function addDays(isoDate, days) {
  const [y, m, d] = isoDate.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

function weekdaySundayZero(isoDate) {
  const [y, m, d] = isoDate.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

function isWeekend(isoDate) {
  const day = weekdaySundayZero(isoDate);
  return day === 0 || day === 6;
}

const HOLIDAYS = new Set([
  "2026-01-01",
  "2026-05-25",
  "2026-07-03",
  "2026-09-07",
  "2026-11-26",
  "2026-11-27",
  "2026-12-24",
  "2026-12-25",
  "2027-01-01",
  "2027-05-31",
  "2027-07-05",
  "2027-09-06",
  "2027-11-25",
  "2027-11-26",
  "2027-12-24",
  "2027-12-27",
]);

function isWorkingDay(isoDate) {
  return !isWeekend(isoDate) && !HOLIDAYS.has(isoDate);
}

function workingDaysInRange(start, end) {
  let count = 0;
  let cursor = start;
  while (cursor <= end) {
    if (isWorkingDay(cursor)) count += 1;
    cursor = addDays(cursor, 1);
  }
  return count;
}

function scheduledDays(tasks, period) {
  const calendar = new Set();
  const working = new Set();
  for (const task of tasks) {
    let start = task.startDate;
    let end = task.endDate;
    if (period) {
      if (start < period.start) start = period.start;
      if (end > period.end) end = period.end;
    }
    while (start <= end) {
      calendar.add(start);
      if (isWorkingDay(start)) working.add(start);
      start = addDays(start, 1);
    }
  }
  return working.size > 0 ? working.size : calendar.size;
}

function periodBudgetHours(full, tasks, period) {
  const total = scheduledDays(tasks);
  const part = scheduledDays(tasks, period);
  if (full <= 0 || total <= 0 || part <= 0) return 0;
  if (part >= total) return full;
  return full * (part / total);
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

assert(workingDaysInRange("2026-12-28", "2027-01-03") === 4, "holiday week has 4 working days");
assert(workingDaysInRange("2026-12-28", "2027-01-03") * 24 === 96, "holiday week crew capacity is 96");
assert(workingDaysInRange("2026-12-21", "2026-12-27") === 3, "Christmas week 2026 has 3 working days");

const crossYearJob = [{ startDate: "2026-12-29", endDate: "2027-01-01" }];
assert(scheduledDays(crossYearJob) === 3, "Dec 29-Jan 1 counts only working days");
assert(
  scheduledDays(crossYearJob, { start: "2026-12-28", end: "2027-01-03" }) === 3,
  "week window still excludes weekend and New Year's Day",
);

const weekendOnly = [{ startDate: "2027-01-02", endDate: "2027-01-03" }];
assert(scheduledDays(weekendOnly) === 2, "weekend-only jobs fall back to calendar days");
assert(periodBudgetHours(48, weekendOnly, { start: "2026-12-28", end: "2027-01-03" }) === 48, "weekend-only proration does not divide by zero");

const utilization = Math.round((58 / 96) * 100);
assert(utilization === 60, "utilization percent");

console.log("capacity ok", workingDaysInRange("2026-12-01", "2026-12-29"));
