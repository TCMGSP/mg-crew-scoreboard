function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

function stoplightHigher(value, green, red) {
  if (value == null) return "neutral";
  if (value >= green) return "green";
  if (red != null && value < red) return "red";
  return "yellow";
}

function stoplightLower(value, green, red) {
  if (value == null) return "neutral";
  if (value <= green) return "green";
  if (red != null && value > red) return "red";
  return "yellow";
}

assert(stoplightHigher(15, 15, 7) === "green", "leads green");
assert(stoplightHigher(10, 15, 7) === "yellow", "leads yellow");
assert(stoplightHigher(6, 15, 7) === "red", "leads red");
assert(stoplightHigher(null, 15, 7) === "neutral", "missing leads stay neutral");
assert(stoplightLower(3, 3, 6) === "green", "callbacks green");
assert(stoplightLower(5, 3, 6) === "yellow", "callbacks yellow");
assert(stoplightLower(7, 3, 6) === "red", "callbacks red");
assert(stoplightLower(0.92, 1, null) === "green", "hours green");
assert(stoplightLower(1.08, 1, null) === "yellow", "hours yellow when red TBD");
assert(stoplightLower(null, 1, null) === "neutral", "missing hours stay neutral");

console.log("q1 checks ok");
