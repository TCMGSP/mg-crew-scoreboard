function savedManHours(budgetHours, actualHours) {
  return Math.max(0, Math.floor((budgetHours - actualHours) / 8) * 8);
}

function hoursTone(actualHours, budgetHours) {
  if (budgetHours <= 0) return actualHours > 0 ? "red" : "green";
  if (actualHours > budgetHours) return "red";
  if (actualHours >= budgetHours * 0.95) return "amber";
  return "green";
}

function paceLabel(actualHours, budgetHours, savedHours) {
  if (budgetHours > 0 && actualHours > budgetHours) return "Over Budget";
  const days = Math.floor(savedHours / 8);
  if (days >= 3) return "On Pace · 3+ Days Saved";
  if (days === 2) return "On Pace · 2-Day Tier";
  if (days === 1) return "On Pace · 1-Day Tier";
  return "On Budget (Hourly)";
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

assert(savedManHours(72, 58) === 8, "1-day saved");
assert(savedManHours(288, 246) === 40, "3+ days saved");
assert(savedManHours(68, 71) === 0, "over budget saves 0");
assert(paceLabel(58, 72, 8) === "On Pace · 1-Day Tier", "1-day tier");
assert(paceLabel(262, 280, 16) === "On Pace · 2-Day Tier", "2-day tier");
assert(paceLabel(246, 288, 40) === "On Pace · 3+ Days Saved", "3+ tier");
assert(paceLabel(71, 68, 0) === "Over Budget", "over budget");
assert(paceLabel(72, 72, 0) === "On Budget (Hourly)", "on budget");
assert(hoursTone(58, 72) === "green", "under budget green");
assert(hoursTone(70, 72) === "amber", "within 5% amber");
assert(hoursTone(71, 68) === "red", "over budget red");
console.log("metrics ok");
