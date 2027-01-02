import { DEFAULT_THRESHOLDS, type KpiThreshold } from "./kpi";
import { LEADERSHIP_THRESHOLDS } from "./leadership-kpi";
import { q1Weeks } from "./q1-calendar";
import {
  cellDate,
  cellNumber,
  cellString,
  colLetter,
  readXlsx,
  type SheetData,
} from "./xlsx-read";

export interface WorkbookScorecard {
  thresholds: KpiThreshold[];
  weekEndings: string[];
  weeks: Record<string, Array<number | null>>;
  cashOnHand: number | null;
  avgDailyExpense: number | null;
  ar: {
    current: number | null;
    d31: number | null;
    d61: number | null;
    d90: number | null;
  };
  margins: {
    estimatedGm: number | null;
    actualGm: number | null;
    jobsCompleted: number;
  };
  netProfitMargin: number | null;
  forecast: {
    week1Ending: string;
    avgDailyExpense: number | null;
    startingCash: number | null;
    lines: Array<{ key: string; label: string; values: Array<number | null> }>;
  };
  filledWeekCells: number;
}

const KPI_ROW_IDS: Record<number, string> = {
  6: "weeklyLeads",
  15: "sfSold",
  17: "resProposed",
  18: "resWon",
  19: "resSent",
  20: "resWonCount",
  22: "commInvitedWon",
  23: "commInvitedSent",
  24: "commInvitedWonCount",
  26: "commBlindWon",
  27: "commBlindSent",
  28: "commBlindWonCount",
  29: "commProposed",
  30: "commWon",
  31: "commSent",
  32: "commWonCount",
  42: "sfLaid",
  43: "sfLaidTimo",
  44: "sfLaidMartin",
  45: "sfLaidFernando",
  46: "sfLaidSubs",
  47: "callbacks",
  48: "callbacksTimo",
  49: "callbacksMartin",
  50: "callbacksFernando",
  51: "hoursBudget",
  52: "hoursActual",
  53: "hoursPct",
  61: "productionBilled",
  62: "depositBilled",
  64: "collected",
  65: "cashOnHand",
  66: "avgDailyExpense",
  67: "cashRunway",
  68: "arCurrent",
  69: "ar31",
  70: "ar61",
  71: "ar90",
  76: "gmEstimated",
  77: "gmActual",
};

const THRESHOLD_NAME_TO_ID: Record<string, string> = {
  "Weekly Leads": "weeklyLeads",
  "SF of Turf Sold": "sfSold",
  "Residential – $ Proposed": "resProposed",
  "Residential – $ Won": "resWon",
  "Residential – # Proposals Sent": "resSent",
  "Residential – # Proposals Won": "resWonCount",
  "Commercial Total – $ Proposed": "commProposed",
  "Commercial Total – $ Won": "commWon",
  "Commercial Total – # Sent": "commSent",
  "Commercial Total – # Won": "commWonCount",
  "SF of Turf Laid – Total": "sfLaid",
  "Crew Hours – Actual as % of Budget": "hoursPct",
  "Returns to Job – Total (max)": "callbacks",
  "Production Revenue Billed": "productionBilled",
  "Deposit Revenue Billed": "depositBilled",
  "Revenue Collected": "collected",
  "Cash Runway (days)": "cashRunway",
  "AR – % Over 30 Days": "arOver30",
  "Gross Margin % – Actual (completed jobs)": "gmActual",
  "Net Profit Margin": "netMargin",
};

function sheetByName(sheets: SheetData[], name: string): SheetData | undefined {
  return sheets.find((sheet) => sheet.name === name);
}

function lastFilled(values: Array<number | null>): number | null {
  for (let i = values.length - 1; i >= 0; i -= 1) {
    if (values[i] != null) return values[i];
  }
  return null;
}

function sumFilled(values: Array<number | null>): number | null {
  const filled = values.filter((value): value is number => value != null);
  if (filled.length === 0) return null;
  return filled.reduce((sum, value) => sum + value, 0);
}

function parseThresholds(sheet: SheetData | undefined): KpiThreshold[] {
  const thresholds = [...DEFAULT_THRESHOLDS, ...LEADERSHIP_THRESHOLDS].map((item) => ({ ...item }));
  if (!sheet) return thresholds;
  for (let row = 6; row <= 93; row += 1) {
    const name = cellString(sheet, `B${row}`);
    const id = THRESHOLD_NAME_TO_ID[name];
    if (!id) continue;
    const current = thresholds.find((item) => item.id === id);
    if (!current) continue;
    const green = cellNumber(sheet, `F${row}`);
    const red = cellNumber(sheet, `G${row}`);
    if (green != null) {
      current.greenAt = green;
      current.weeklyTarget = green;
    }
    if (red != null) current.redAt = red;
    const better = cellString(sheet, `E${row}`).toLowerCase();
    if (better === "higher" || better === "lower" || better === "info") {
      current.betterIf = better;
    }
  }
  return thresholds;
}

function parseQuarterWeeks(sheet: SheetData | undefined): {
  weekEndings: string[];
  weeks: Record<string, Array<number | null>>;
  filledWeekCells: number;
} {
  const weekEndings: string[] = q1Weeks().map((week) => week.end);
  const weeks: Record<string, Array<number | null>> = {};
  let filledWeekCells = 0;
  if (!sheet) return { weekEndings, weeks, filledWeekCells };

  for (const [rowText, id] of Object.entries(KPI_ROW_IDS)) {
    const row = Number(rowText);
    const values: Array<number | null> = [];
    for (let i = 0; i < 13; i += 1) {
      const value = cellNumber(sheet, `${colLetter(8 + i)}${row}`);
      values.push(value);
      if (value != null) filledWeekCells += 1;
    }
    weeks[id] = values;
  }

  if (!weeks.sfLaid?.some((value) => value != null)) {
    weeks.sfLaid = Array.from({ length: 13 }, (_, i) => {
      const parts = ["sfLaidTimo", "sfLaidMartin", "sfLaidFernando", "sfLaidSubs"]
        .map((key) => weeks[key]?.[i] ?? null)
        .filter((value): value is number => value != null);
      return parts.length ? parts.reduce((sum, value) => sum + value, 0) : null;
    });
  }
  if (!weeks.commWon?.some((value) => value != null)) {
    weeks.commWon = Array.from({ length: 13 }, (_, i) => {
      const a = weeks.commInvitedWon?.[i];
      const b = weeks.commBlindWon?.[i];
      if (a == null && b == null) return null;
      return (a ?? 0) + (b ?? 0);
    });
  }
  if (!weeks.callbacks?.some((value) => value != null)) {
    weeks.callbacks = Array.from({ length: 13 }, () => null);
  }
  if (!weeks.hoursPct?.some((value) => value != null)) {
    weeks.hoursPct = Array.from({ length: 13 }, (_, i) => {
      const actual = weeks.hoursActual?.[i];
      const budget = weeks.hoursBudget?.[i];
      if (actual == null || budget == null || budget === 0) return null;
      return actual / budget;
    });
  }
  return { weekEndings, weeks, filledWeekCells };
}

function parseJobMargins(sheet: SheetData | undefined): WorkbookScorecard["margins"] {
  if (!sheet) return { estimatedGm: null, actualGm: null, jobsCompleted: 0 };
  let revenue = 0;
  let estCost = 0;
  let actCost = 0;
  let jobs = 0;
  for (let row = 5; row <= 204; row += 1) {
    const name = cellString(sheet, `A${row}`);
    const contract = cellNumber(sheet, `D${row}`);
    if (!name || contract == null || contract <= 0) continue;
    const estimated = cellNumber(sheet, `E${row}`);
    const actual = cellNumber(sheet, `F${row}`);
    jobs += 1;
    revenue += contract;
    if (estimated != null) estCost += estimated;
    if (actual != null) actCost += actual;
  }
  return {
    estimatedGm: revenue > 0 && estCost > 0 ? 1 - estCost / revenue : null,
    actualGm: revenue > 0 && actCost > 0 ? 1 - actCost / revenue : null,
    jobsCompleted: jobs,
  };
}

function parseForecast(sheet: SheetData | undefined): WorkbookScorecard["forecast"] {
  const labels: Array<{ row: number; key: string; label: string }> = [
    { row: 7, key: "startingCash", label: "Starting cash" },
    { row: 9, key: "collections", label: "Collections on invoices / AR" },
    { row: 10, key: "deposits", label: "Customer deposits" },
    { row: 11, key: "otherIn", label: "Other cash in" },
    { row: 14, key: "payroll", label: "Payroll (incl. payroll taxes)" },
    { row: 15, key: "materials", label: "Materials (turf, base, pavers, rock)" },
    { row: 16, key: "subs", label: "Subcontractors" },
    { row: 17, key: "equipment", label: "Equipment, vehicle & loan payments" },
    { row: 18, key: "overhead", label: "Rent, insurance & overhead" },
    { row: 19, key: "marketing", label: "Marketing / ad spend" },
    { row: 20, key: "taxes", label: "Sales & income taxes" },
    { row: 21, key: "draws", label: "Owner draws / distributions" },
    { row: 22, key: "otherOut", label: "Other cash out" },
  ];
  const empty = {
    week1Ending: "2027-01-01",
    avgDailyExpense: null as number | null,
    startingCash: null as number | null,
    lines: labels.map((line) => ({
      key: line.key,
      label: line.label,
      values: Array.from({ length: 13 }, () => null as number | null),
    })),
  };
  if (!sheet) return empty;
  empty.week1Ending = cellDate(sheet, "B3") ?? empty.week1Ending;
  empty.avgDailyExpense = cellNumber(sheet, "B4");
  empty.startingCash = cellNumber(sheet, "B7");
  empty.lines = labels.map((line) => ({
    key: line.key,
    label: line.label,
    values: Array.from({ length: 13 }, (_, i) => cellNumber(sheet, `${colLetter(2 + i)}${line.row}`)),
  }));
  return empty;
}

export function parseScorecardWorkbook(buf: Buffer): WorkbookScorecard {
  const sheets = readXlsx(buf);
  const quarter = parseQuarterWeeks(sheetByName(sheets, "Q1 2027"));
  const cashSeries = quarter.weeks.cashOnHand ?? [];
  const expenseSeries = quarter.weeks.avgDailyExpense ?? [];
  return {
    thresholds: parseThresholds(sheetByName(sheets, "KPI Thresholds")),
    weekEndings: quarter.weekEndings,
    weeks: quarter.weeks,
    cashOnHand: lastFilled(cashSeries),
    avgDailyExpense: lastFilled(expenseSeries),
    ar: {
      current: lastFilled(quarter.weeks.arCurrent ?? []),
      d31: lastFilled(quarter.weeks.ar31 ?? []),
      d61: lastFilled(quarter.weeks.ar61 ?? []),
      d90: lastFilled(quarter.weeks.ar90 ?? []),
    },
    margins: parseJobMargins(sheetByName(sheets, "Job Margins")),
    netProfitMargin: null,
    forecast: parseForecast(sheetByName(sheets, "13-Wk Cash Forecast")),
    filledWeekCells: quarter.filledWeekCells,
  };
}

export function emptyWorkbook(): WorkbookScorecard {
  return {
    thresholds: [...DEFAULT_THRESHOLDS, ...LEADERSHIP_THRESHOLDS].map((item) => ({ ...item })),
    weekEndings: q1Weeks().map((week) => week.end),
    weeks: {},
    cashOnHand: null,
    avgDailyExpense: null,
    ar: { current: null, d31: null, d61: null, d90: null },
    margins: { estimatedGm: null, actualGm: null, jobsCompleted: 0 },
    netProfitMargin: null,
    forecast: {
      week1Ending: "2027-01-01",
      avgDailyExpense: null,
      startingCash: null,
      lines: [],
    },
    filledWeekCells: 0,
  };
}

export function qtdFromWeeks(
  values: Array<number | null> | undefined,
  weeksElapsed: number,
  mode: "sum" | "last" | "avg",
): number | null {
  if (!values || weeksElapsed <= 0) return null;
  const slice = values.slice(0, weeksElapsed);
  if (mode === "last") return lastFilled(slice);
  if (mode === "avg") {
    const filled = slice.filter((value): value is number => value != null);
    if (!filled.length) return null;
    return filled.reduce((sum, value) => sum + value, 0) / filled.length;
  }
  return sumFilled(slice);
}
