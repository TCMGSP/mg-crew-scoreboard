import { etDateString } from "./dates";
import { stoplightFor, thresholdById } from "./kpi";
import { GROSS_MARGIN_TARGET, LEADERSHIP_THRESHOLDS } from "./leadership-kpi";
import { leadershipLocked } from "./leadership-auth";
import { q1ToDateRange, q1Weeks } from "./q1-calendar";
import { fetchLiveArAging } from "./q1-jobtread";
import { sampleWorkbookOverlay } from "./q1-sample";
import { buildPublicQ1Scorecard } from "./q1-scorecard";
import type { CashForecastWeek, LeadershipPayload, WeeklyScorecardRow } from "./q1-types";
import { isDemoMode } from "./runtime";
import { loadScorecardWorkbook, storeStatus } from "./scorecard-store";
import { qtdFromWeeks, type WorkbookScorecard } from "./workbook";

function round(value: number | null): number | null {
  return value == null ? null : Math.round(value);
}

function leadershipThreshold(workbook: WorkbookScorecard, id: string) {
  return (
    workbook.thresholds.find((item) => item.id === id) ??
    LEADERSHIP_THRESHOLDS.find((item) => item.id === id) ??
    thresholdById(workbook.thresholds, "weeklyLeads")
  );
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
    const threshold = leadershipThreshold(
      workbook,
      id === "cashOnHand" || id === "avgDailyExpense" ? "cashRunway" : id === "gmActual" ? "gmActual" : id,
    );
    const values = workbook.weeks[id] ?? Array(13).fill(null);
    const qtd = qtdFromWeeks(
      values,
      weeksElapsed,
      id === "hoursPct" || id === "cashOnHand" || id === "avgDailyExpense" || id === "cashRunway" || id === "gmActual"
        ? "last"
        : "sum",
    );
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
      tone: stoplightFor(qtd, leadershipThreshold(workbook, id === "gmActual" ? "gmActual" : id === "cashRunway" ? "cashRunway" : threshold.id)),
    };
  });
}

export async function buildLeadershipPayload(now = new Date(), demoRequest = false): Promise<LeadershipPayload> {
  const demo = isDemoMode(demoRequest);
  const publicPayload = await buildPublicQ1Scorecard({ now, demo });
  const loaded = await loadScorecardWorkbook();
  const qtd = q1ToDateRange(now);
  const workbook = demo && qtd.started ? sampleWorkbookOverlay(loaded.workbook) : loaded.workbook;
  const grantKey = process.env.JOBTREAD_GRANT_KEY?.trim();
  const storage = storeStatus();

  let ar = workbook.ar;
  let arLive = false;
  if (grantKey && !demo) {
    try {
      ar = await fetchLiveArAging(grantKey, etDateString(now));
      arLive = true;
    } catch (error) {
      const message = error instanceof Error ? error.message : "unknown error";
      console.error("Live AR aging failed; showing workbook or empty AR.", message);
    }
  }

  const cashOnHand = workbook.cashOnHand;
  const avgDailyExpense = workbook.avgDailyExpense;
  const cashRunwayDays =
    cashOnHand != null && avgDailyExpense ? cashOnHand / avgDailyExpense : null;
  const arTotal =
    ar.current == null && ar.d31 == null && ar.d61 == null && ar.d90 == null
      ? null
      : (ar.current ?? 0) + (ar.d31 ?? 0) + (ar.d61 ?? 0) + (ar.d90 ?? 0);
  const over30 =
    arTotal && arTotal > 0 ? ((ar.d31 ?? 0) + (ar.d61 ?? 0) + (ar.d90 ?? 0)) / arTotal : null;
  const billedQtd = publicPayload.cards.find((card) => card.id === "productionBilled")?.qtdValue;
  const depositQtd = publicPayload.cards.find((card) => card.id === "depositBilled")?.qtdValue;
  const billed = billedQtd != null || depositQtd != null ? (billedQtd ?? 0) + (depositQtd ?? 0) : null;
  const days = qtd.started
    ? Math.max(1, Math.round((Date.parse(`${qtd.end}T00:00:00Z`) - Date.parse(`${qtd.start}T00:00:00Z`)) / 86400000) + 1)
    : 0;
  const avgDailyBilled = billed != null && days > 0 ? billed / days : null;
  const dso = arTotal != null && avgDailyBilled ? arTotal / avgDailyBilled : null;
  const estimatedGm = workbook.margins.estimatedGm;
  const actualGm = workbook.margins.actualGm;
  const locked = leadershipLocked();
  const gmThreshold = { ...leadershipThreshold(workbook, "gmActual"), greenAt: GROSS_MARGIN_TARGET, weeklyTarget: GROSS_MARGIN_TARGET };

  return {
    mode: demo ? "sample" : publicPayload.mode === "live" && arLive ? "live" : publicPayload.mode,
    statusLabel: demo ? "Demo Data — local only" : publicPayload.statusLabel,
    generatedAt: now.toISOString(),
    unlockedPreview: !locked,
    lockBanner: locked ? null : "Local preview only. Set LEADERSHIP_ACCESS_KEY before deploying.",
    storageNote: storage.durable ? null : storage.setup,
    uploadEnabled: storage.durable || demo,
    cashOnHand,
    avgDailyExpense,
    cashRunwayDays: cashRunwayDays == null ? null : Math.round(cashRunwayDays),
    cashRunwayTone: stoplightFor(cashRunwayDays, leadershipThreshold(workbook, "cashRunway")),
    forecast: buildForecast(workbook),
    margins: {
      estimatedGm,
      actualGm,
      variancePts: actualGm != null && estimatedGm != null ? actualGm - estimatedGm : null,
      gmTone: stoplightFor(actualGm, gmThreshold),
      planTarget: GROSS_MARGIN_TARGET,
      netProfitMargin: workbook.netProfitMargin,
      netTone: stoplightFor(workbook.netProfitMargin, leadershipThreshold(workbook, "netMargin")),
      jobsCompleted: workbook.margins.jobsCompleted,
    },
    ar: {
      current: ar.current,
      d31: ar.d31,
      d61: ar.d61,
      d90: ar.d90,
      total: arTotal,
      over30Pct: over30,
      over30Tone: stoplightFor(over30, leadershipThreshold(workbook, "arOver30")),
      dso: dso == null ? null : Math.round(dso),
    },
    weeks: q1Weeks().map((item) => ({ index: item.index, ending: item.end, label: item.label })),
    scorecard: scorecardRows(workbook, qtd.weeksElapsed),
    publicCards: publicPayload.cards,
    thresholds: [...publicPayload.cards.map((card) => thresholdById(workbook.thresholds, card.id)), ...LEADERSHIP_THRESHOLDS],
  };
}
