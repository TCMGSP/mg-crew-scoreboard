function addDays(isoDate, days) {
  const [y, m, d] = isoDate.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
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
  const days = new Set();
  for (const task of tasks) {
    const start0 = task.startDate || task.endDate;
    const end0 = task.endDate || task.startDate;
    if (!start0 || !end0) continue;
    let start = period ? (start0 > period.start ? start0 : period.start) : start0;
    let end = period ? (end0 < period.end ? end0 : period.end) : end0;
    while (start <= end) {
      days.add(start);
      start = addDays(start, 1);
    }
  }
  return days.size;
}

function periodBudgetHours(fullBudgetHours, tasks, period) {
  const totalDays = scheduledDays(tasks);
  const periodDays = scheduledDays(tasks, period);
  if (fullBudgetHours <= 0 || totalDays <= 0 || periodDays <= 0) return 0;
  if (periodDays >= totalDays) return fullBudgetHours;
  return fullBudgetHours * (periodDays / totalDays);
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
const decemberBudget = periodBudgetHours(3996, longJob, { start: "2026-12-01", end: "2026-12-26" });
assert(Math.round(decemberBudget) === Math.round(3996 * (26 / 92)), "MTD share follows scheduled days");
console.log("budget ok", Math.round(decemberBudget));
