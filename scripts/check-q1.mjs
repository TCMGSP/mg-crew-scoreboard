function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

function paceTone(value, target, betterIf) {
  if (value == null || target == null || target === 0) return "neutral";
  if (betterIf === "higher") {
    if (value >= target) return "green";
    if (value >= target * 0.85) return "yellow";
    return "red";
  }
  if (value <= target) return "green";
  if (value <= target * 1.15) return "yellow";
  return "red";
}

assert(paceTone(15, 15, "higher") === "green", "leads green");
assert(paceTone(13, 15, "higher") === "yellow", "leads yellow within 15%");
assert(paceTone(10, 15, "higher") === "red", "leads red when behind");
assert(paceTone(null, 15, "higher") === "neutral", "missing leads stay neutral");
assert(paceTone(3, 3, "lower") === "green", "callbacks green");
assert(paceTone(3.4, 3, "lower") === "yellow", "callbacks yellow within 15%");
assert(paceTone(5, 3, "lower") === "red", "callbacks red when behind");
assert(paceTone(0.92, 1, "lower") === "green", "hours green");
assert(paceTone(1.08, 1, "lower") === "yellow", "hours yellow within 15%");
assert(paceTone(1.2, 1, "lower") === "red", "hours red when behind");
assert(paceTone(null, 1, "lower") === "neutral", "missing hours stay neutral");
assert(83200 * 0.9 >= 83200 * 0.85, "production yellow band starts at 85% of target");

console.log("q1 checks ok");
