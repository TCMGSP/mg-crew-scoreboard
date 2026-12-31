import { etDateString } from "./dates";
import { stoplightFor, thresholdById } from "./kpi";
import { leadershipLocked } from "./leadership-auth";
import { currentScorecardWeek, q1ToDateRange, q1Weeks } from "./q1-calendar";
import { fetchLiveArAging } from "./q1-jobtread";
import { sampleWorkbookOverlay } from "./q1-sample";
import { buildPublicQ1Scorecard, getWorkbookSnapshot } from "./q1-scorecard";
import type { CashForecastWeek, LeadershipPayload, WeeklyScorecardRow } from "./q1-types";
import { qtdFromWeeks, type WorkbookScorecard } from "./workbook";

function round(value: number | null): number | null {
  return value == null ? null : Math.round(value);
}

function buildForecast(workbook: WorkbookScorecard): LeadershipPayload["forecast"] {
  const weeks = q1Weeks();
  const line = (key: string) =>
    workbook.forecast.lines.find((item) => item.key === key)?.values ?? Array(13).fill(null);
  const collections = line("collections");
  const deposits = line("deposits");
  const otherIn = line("otherIn");
  const outs = ["payroll", "materials", "subs", "equipment", "overhead", "marketing", "taxes", "draws", "otherOut"].map(line);
  const expense = workbook.forecast.avgDailyExpense ?? workbook.avgDailyExpense;
  let starting = workbook.forecast.startingCash ?? workbook.cashOnHand;
  const forecastWeeks: CashForecastWeek[] = weeks.map((week, index) => {
    const cashIn = [collections[index], deposits[index], otherIn[index]].every((value) => value == null)
      ? null
      : (collections[index] ?? 0) + (deposits[index] ?? 0) + (otherIn[index] ?? 0);
    const cashOut = outs.every((series) => series[index] == null)
      ? null
      : outs.reduce((sum, series) => sum + (series[index] ?? 0), 0);
    const net = cashIn == null && cashOut == null ? null : (cashIn ?? 0) - (cashOut ?? 0);
    const ending = starting == null ? null : starting + (net ?? 0);
    const runway = ending != null && expense ? ending / expense : null;
    const row: CashForecastWeek = {
      weekEnding: week.end,
      startingCash: round(starting),
      cashIn: round(cashIn),
      cashOut: round(cashOut),
      netCash: round(net),
      endingCash: round(ending),
      runwayDays: runway == null ? null : Math.round(runway),
    };
    starting = ending;
    return row;
  });

  return {
    week1Ending: workbook.forecast.week1Ending,
    weeks: forecastWeeks,
    lines: workbook.forecast.lines.map((item) => ({
      label: item.label,
      values: item.values,
    })),
  };
}

function scorecardRows(workbook: WorkbookScorecard, weeksElapsed: number): WeeklyScorecardRow[] {
  const ids = [
    "weeklyLeads",
    "sfSold",
    "resWon",
    "resSent",
    "resWonCount",
    "commWon",
    "commSent",
    "commWonCount",
    "sfLaid",
    "hoursPct",
    "callbacks",
    "productionBilled",
    "depositBilled",
    "collected",
    "cashOnHand",
    "avgDailyExpense",
    "cashRunway",
    "gmActual",
  ];
  return ids.map((id) => {
    const threshold = thresholdById(workbook.thresholds, id === "cashOnHand" || id === "avgDailyExpense" ? "cashRunway" : id);
    const values = workbook.weeks[id] ?? Array(13).fill(null);
    const qtd = qtdFromWeeks(values, weeksElapsed, id === "hoursPct" || id === "cashOnHand" || id === "avgDailyExpense" || id === "cashRunway" || id === "gmActual" ? "last" : "sum");
    return {
      id,
      section: threshold.section,
      name:
        id === "cashOnHand"
          ? "Cash on Hand ($)"
          : id === "avgDailyExpense"
            ? "Average Daily Expense ($)"
            : id === "cashRunway"
              ? "Cash Runway (days)"
              : id === "gmActual"
                ? "Gross Margin % – Actual"
                : threshold.name,
      format:
        id === "cashOnHand" || id === "avgDailyExpense"
          ? "money"
          : id === "cashRunway"
            ? "days"
            : id === "gmActual" || id === "hoursPct"
              ? "percent"
              : threshold.format,
      values,
      qtd,
      tone: stoplightFor(qtd, thresholdById(workbook.thresholds, id === "gmActual" ? "gmActual" : id === "cashRunway" ? "cashRunway" : threshold.id)),
    };
  });
}

export async function buildLeadershipPayload(now = new Date()): Promise<LeadershipPayload> {
  const publicPayload = await buildPublicQ1Scorecard({ now });
  const raw = getWorkbookSnapshot();
  const grantKey = process.env.JOBTREAD_GRANT_KEY?.trim();
  const workbook = raw.filledWeekCells > 0 ? raw : sampleWorkbookOverlay(raw);
  const usingSampleFinance = raw.cashOnHand == null && raw.forecast.startingCash == null;
  const financeBook = usingSampleFinance ? sampleWorkbookOverlay(raw) : workbook;
  const qtd = q1ToDateRange(now);
  const week = currentScorecardWeek(now);

  let ar = financeBook.ar;
  let arLive = false;
  if (grantKey) {
    try {
      ar = await fetchLiveArAging(grantKey, etDateString(now));
      arLive = true;
    } catch (error) {
      const message = error instanceof Error ? error.message : "unknown error";
      console.error("Live AR aging failed; using workbook/sample.", message);
    }
  }

  const cashOnHand = financeBook.cashOnHand;
  const avgDailyExpense = financeBook.avgDailyExpense;
  const cashRunwayDays =
    cashOnHand != null && avgDailyExpense ? cashOnHand / avgDailyExpense : null;
  const arTotal =
    ar.current == null && ar.d31 == null && ar.d61 == null && ar.d90 == null
      ? null
      : (ar.current ?? 0) + (ar.d31 ?? 0) + (ar.d61 ?? 0) + (ar.d90 ?? 0);
  const over30 =
    arTotal && arTotal > 0 ? ((ar.d31 ?? 0) + (ar.d61 ?? 0) + (ar.d90 ?? 0)) / arTotal : null;
  const billedQtd = publicPayload.cards.find((card) => card.id === "productionBilled")?.qtdValue ?? 0;
  const depositQtd = publicPayload.cards.find((card) => card.id === "depositBilled")?.qtdValue ?? 0;
  const days = Math.max(1, Math.round((Date.parse(`${qtd.end}T00:00:00Z`) - Date.parse(`${qtd.start}T00:00:00Z`)) / 86400000) + 1);
  const avgDailyBilled = (billedQtd + depositQtd) / days;
  const dso = arTotal != null && avgDailyBilled > 0 ? arTotal / avgDailyBilled : null;
  const estimatedGm = financeBook.margins.estimatedGm;
  const actualGm = financeBook.margins.actualGm;
  const locked = leadershipLocked();

  return {
    mode: publicPayload.mode === "live" && arLive ? "live" : publicPayload.mode === "sample" ? "sample" : "mixed",
    statusLabel: publicPayload.statusLabel,
    generatedAt: now.toISOString(),
    unlockedPreview: !locked,
    lockBanner: locked ? null : "Set LEADERSHIP_ACCESS_KEY to lock in production",
    cashOnHand,
    avgDailyExpense,
    cashRunwayDays: cashRunwayDays == null ? null : Math.round(cashRunwayDays),
    cashRunwayTone: stoplightFor(cashRunwayDays, thresholdById(financeBook.thresholds, "cashRunway")),
    forecast: buildForecast(financeBook),
    margins: {
      estimatedGm,
      actualGm,
      variancePts: actualGm != null && estimatedGm != null ? actualGm - estimatedGm : null,
      gmTone: stoplightFor(actualGm, thresholdById(financeBook.thresholds, "gmActual")),
      planTarget: 0.42,
      workbookTarget: 0.45,
      netProfitMargin: financeBook.netProfitMargin,
      netTone: stoplightFor(financeBook.netProfitMargin, thresholdById(financeBook.thresholds, "netMargin")),
      jobsCompleted: financeBook.margins.jobsCompleted,
    },
    ar: {
      current: ar.current,
      d31: ar.d31,
      d61: ar.d61,
      d90: ar.d90,
      total: arTotal,
      over30Pct: over30,
      over30Tone: stoplightFor(over30, thresholdById(financeBook.thresholds, "arOver30")),
      dso: dso == null ? null : Math.round(dso),
    },
    weeks: q1Weeks().map((item) => ({ index: item.index, ending: item.end, label: item.label })),
    scorecard: scorecardRows(financeBook, qtd.weeksElapsed),
    publicCards: publicPayload.cards,
    thresholds: financeBook.thresholds,
  };
}

export function currentLeadershipWeekLabel(now = new Date()): string {
  return currentScorecardWeek(now).label;
}
