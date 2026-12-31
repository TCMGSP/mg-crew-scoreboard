import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

function stoplightHigher(value, green, red) {
  if (value >= green) return "green";
  if (red != null && value < red) return "red";
  return "yellow";
}

function stoplightLower(value, green, red) {
  if (value <= green) return "green";
  if (red != null && value > red) return "red";
  return "yellow";
}

assert(stoplightHigher(15, 15, 7) === "green", "leads green");
assert(stoplightHigher(10, 15, 7) === "yellow", "leads yellow");
assert(stoplightHigher(6, 15, 7) === "red", "leads red");
assert(stoplightLower(3, 3, 6) === "green", "callbacks green");
assert(stoplightLower(5, 3, 6) === "yellow", "callbacks yellow");
assert(stoplightLower(7, 3, 6) === "red", "callbacks red");
assert(stoplightLower(0.92, 1, null) === "green", "hours green");
assert(stoplightLower(1.08, 1, null) === "yellow", "hours yellow when red TBD");

const xlsx = readFileSync(new URL("../data/MG_Scorecard_2027_4.2M_DRAFT.xlsx", import.meta.url));
assert(xlsx.subarray(0, 2).toString() === "PK", "workbook is xlsx zip");

console.log("q1 checks ok");
void require;
