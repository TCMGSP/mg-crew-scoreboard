import type { WorkbookScorecard } from "./workbook";

export interface ManualMetrics {
  weeklyLeads: number;
  sfSold: number;
  resWon: number;
  resProposed: number;
  resSent: number;
  resWonCount: number;
  commWon: number;
  commProposed: number;
  commSent: number;
  commWonCount: number;
  sfLaid: number;
  hoursActual: number;
  hoursBudget: number;
  callbacks: number;
  productionBilled: number;
  depositBilled: number;
  collected: number;
}

export const SAMPLE_WEEK: ManualMetrics = {
  weeklyLeads: 16,
  sfSold: 10840,
  resWon: 21450,
  resProposed: 172400,
  resSent: 9,
  resWonCount: 2,
  commWon: 67200,
  commProposed: 1410000,
  commSent: 11,
  commWonCount: 1,
  sfLaid: 8350,
  hoursActual: 312,
  hoursBudget: 348,
  callbacks: 2,
  productionBilled: 86420,
  depositBilled: 19650,
  collected: 91240,
};

export const SAMPLE_QTD_MULTIPLIER = 1;

export const SAMPLE_LEADERSHIP = {
  cashOnHand: 412800,
  avgDailyExpense: 3761,
  ar: { current: 186400, d31: 42800, d61: 16400, d90: 9200 },
  estimatedGm: 0.46,
  actualGm: 0.438,
  jobsCompleted: 7,
  netProfitMargin: 0.142,
  forecastStartingCash: 412800,
  forecastCollections: [82000, 91000, 78000, 88000, 94000, 86000, 90000, 87000, 93000, 89000, 91000, 85000, 88000],
  forecastDeposits: [18000, 21000, 16000, 19000, 22000, 17500, 20000, 18500, 19500, 21000, 18000, 17000, 19000],
  forecastPayroll: [28600, 28600, 41200, 28600, 28600, 41200, 28600, 28600, 41200, 28600, 28600, 41200, 28600],
  forecastMaterials: [24000, 31000, 22000, 28000, 26000, 30000, 25000, 27000, 24000, 29000, 23000, 26000, 25000],
  forecastSubs: [8000, 12000, 6000, 9000, 11000, 7000, 10000, 8000, 9000, 7500, 8500, 9500, 8000],
  forecastOverhead: [9200, 9200, 9200, 9200, 9200, 9200, 9200, 9200, 9200, 9200, 9200, 9200, 9200],
};

export function sampleWorkbookOverlay(base: WorkbookScorecard): WorkbookScorecard {
  if (base.filledWeekCells > 0) return base;
  const weeks = { ...base.weeks };
  const put = (id: string, value: number) => {
    weeks[id] = [value, ...Array.from({ length: 12 }, () => null)];
  };
  put("weeklyLeads", SAMPLE_WEEK.weeklyLeads);
  put("sfSold", SAMPLE_WEEK.sfSold);
  put("resWon", SAMPLE_WEEK.resWon);
  put("resProposed", SAMPLE_WEEK.resProposed);
  put("resSent", SAMPLE_WEEK.resSent);
  put("resWonCount", SAMPLE_WEEK.resWonCount);
  put("commWon", SAMPLE_WEEK.commWon);
  put("commProposed", SAMPLE_WEEK.commProposed);
  put("commSent", SAMPLE_WEEK.commSent);
  put("commWonCount", SAMPLE_WEEK.commWonCount);
  put("sfLaid", SAMPLE_WEEK.sfLaid);
  put("hoursActual", SAMPLE_WEEK.hoursActual);
  put("hoursBudget", SAMPLE_WEEK.hoursBudget);
  put("hoursPct", SAMPLE_WEEK.hoursActual / SAMPLE_WEEK.hoursBudget);
  put("callbacks", SAMPLE_WEEK.callbacks);
  put("productionBilled", SAMPLE_WEEK.productionBilled);
  put("depositBilled", SAMPLE_WEEK.depositBilled);
  put("collected", SAMPLE_WEEK.collected);
  put("cashOnHand", SAMPLE_LEADERSHIP.cashOnHand);
  put("avgDailyExpense", SAMPLE_LEADERSHIP.avgDailyExpense);
  put("arCurrent", SAMPLE_LEADERSHIP.ar.current);
  put("ar31", SAMPLE_LEADERSHIP.ar.d31);
  put("ar61", SAMPLE_LEADERSHIP.ar.d61);
  put("ar90", SAMPLE_LEADERSHIP.ar.d90);
  return {
    ...base,
    weeks,
    cashOnHand: SAMPLE_LEADERSHIP.cashOnHand,
    avgDailyExpense: SAMPLE_LEADERSHIP.avgDailyExpense,
    ar: SAMPLE_LEADERSHIP.ar,
    margins: {
      estimatedGm: SAMPLE_LEADERSHIP.estimatedGm,
      actualGm: SAMPLE_LEADERSHIP.actualGm,
      jobsCompleted: SAMPLE_LEADERSHIP.jobsCompleted,
    },
    netProfitMargin: SAMPLE_LEADERSHIP.netProfitMargin,
    forecast: {
      week1Ending: base.forecast.week1Ending,
      avgDailyExpense: SAMPLE_LEADERSHIP.avgDailyExpense,
      startingCash: SAMPLE_LEADERSHIP.forecastStartingCash,
      lines: [
        { key: "startingCash", label: "Starting cash", values: [SAMPLE_LEADERSHIP.forecastStartingCash, ...Array(12).fill(null)] },
        { key: "collections", label: "Collections on invoices / AR", values: SAMPLE_LEADERSHIP.forecastCollections },
        { key: "deposits", label: "Customer deposits", values: SAMPLE_LEADERSHIP.forecastDeposits },
        { key: "otherIn", label: "Other cash in", values: Array(13).fill(0) },
        { key: "payroll", label: "Payroll (incl. payroll taxes)", values: SAMPLE_LEADERSHIP.forecastPayroll },
        { key: "materials", label: "Materials (turf, base, pavers, rock)", values: SAMPLE_LEADERSHIP.forecastMaterials },
        { key: "subs", label: "Subcontractors", values: SAMPLE_LEADERSHIP.forecastSubs },
        { key: "equipment", label: "Equipment, vehicle & loan payments", values: Array(13).fill(4200) },
        { key: "overhead", label: "Rent, insurance & overhead", values: SAMPLE_LEADERSHIP.forecastOverhead },
        { key: "marketing", label: "Marketing / ad spend", values: Array(13).fill(3500) },
        { key: "taxes", label: "Sales & income taxes", values: Array(13).fill(2800) },
        { key: "draws", label: "Owner draws / distributions", values: Array(13).fill(0) },
        { key: "otherOut", label: "Other cash out", values: Array(13).fill(1500) },
      ],
    },
    filledWeekCells: 1,
  };
}
