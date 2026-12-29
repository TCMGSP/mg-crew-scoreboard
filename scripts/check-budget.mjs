function addDays(isoDate, days) {
  const [y, m, d] = isoDate.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

function weekdaySundayZero(isoDate) {
  const [y, m, d] = isoDate.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

const HOLIDAYS = new Set([
  "2026-11-26",
  "2026-11-27",
  "2026-12-24",
  "2026-12-25",
  "2027-01-01",
]);

function isWorkingDay(isoDate) {
  const day = weekdaySundayZero(isoDate);
  return day !== 0 && day !== 6 && !HOLIDAYS.has(isoDate);
}

function isLaborHourUnit(unitName) {
  if (!unitName) return true;
  return /^(hr|hrs|hour|hours)$/i.test(unitName.trim());
}

function isChangeOrder(documentName) {
  return /change\s*order/i.test(documentName ?? "");
}

function laborBudgetHours(items) {
  const budgets = new Map();
  for (const item of items) {
    if (!item.jobId || !isLaborHourUnit(item.unitName) || isChangeOrder(item.documentName)) continue;
    budgets.set(item.jobId, (budgets.get(item.jobId) ?? 0) + (item.quantity ?? 0));
  }
  return budgets;
}

function scheduledDays(tasks, period) {
  const calendar = new Set();
  const working = new Set();
  for (const task of tasks) {
    let start = task.startDate || task.endDate;
    let end = task.endDate || task.startDate;
    if (period) {
      if (start < period.start) start = period.start;
      if (end > period.end) end = period.end;
    }
    while (start && end && start <= end) {
      calendar.add(start);
      if (isWorkingDay(start)) working.add(start);
      start = addDays(start, 1);
    }
  }
  return working.size > 0 ? working.size : calendar.size;
}

function periodBudgetHours(fullBudgetHours, tasks, period) {
  const totalDays = scheduledDays(tasks);
  const periodDays = scheduledDays(tasks, period);
  if (fullBudgetHours <= 0 || totalDays <= 0 || periodDays <= 0) return 0;
  if (periodDays >= totalDays) return fullBudgetHours;
  return fullBudgetHours * (periodDays / totalDays);
}

function workingDays(start, end) {
  let count = 0;
  let cursor = start;
  while (cursor <= end) {
    if (isWorkingDay(cursor)) count += 1;
    cursor = addDays(cursor, 1);
  }
  return count;
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

const budgets = laborBudgetHours([
  { jobId: "a", quantity: 72, unitName: "Hr", documentName: "Residential Proposal" },
  { jobId: "a", quantity: 8, unitName: "Hr", documentName: "Change Order" },
  { jobId: "a", quantity: 3, unitName: "Each", documentName: "Proposal" },
]);
assert(budgets.get("a") === 72, "ignore change orders and non-hour units");

const shortJob = [{ startDate: "2026-12-21", endDate: "2026-12-22" }];
assert(periodBudgetHours(72, shortJob, { start: "2026-12-21", end: "2026-12-27" }) === 72, "in-week job keeps full budget");

const longJob = [{ startDate: "2026-10-01", endDate: "2026-12-31" }];
const totalWorking = workingDays("2026-10-01", "2026-12-31");
const decemberWorking = workingDays("2026-12-01", "2026-12-26");
const decemberBudget = periodBudgetHours(3996, longJob, { start: "2026-12-01", end: "2026-12-26" });
assert(
  Math.round(decemberBudget) === Math.round(3996 * (decemberWorking / totalWorking)),
  "MTD share follows working days",
);

const holidaySpan = [{ startDate: "2026-12-29", endDate: "2027-01-01" }];
assert(scheduledDays(holidaySpan) === 3, "Dec 29-Jan 1 excludes weekend and New Year's Day");
console.log("budget ok", Math.round(decemberBudget), totalWorking, decemberWorking);
