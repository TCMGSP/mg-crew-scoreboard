import {
  gaugePercent,
  paceTarget,
  stoplightFor,
  thresholdById,
  type KpiThreshold,
} from "./kpi";
import { publicSafeJson } from "./privacy";
import {
  currentScorecardWeek,
  formatWeekEndingLabel,
  q1ToDateRange,
  q1Weeks,
} from "./q1-calendar";
import { fetchLivePeriod, type LivePeriodMetrics } from "./q1-jobtread";
import { SAMPLE_WEEK, sampleWorkbookOverlay } from "./q1-sample";
import type { KpiCard, MetricSource, PublicQ1Payload } from "./q1-types";
import { loadDefaultWorkbook, qtdFromWeeks, type WorkbookScorecard } from "./workbook";

const CACHE_MS = 5 * 60 * 1000;

let publicCache: { expiresAt: number; payload: PublicQ1Payload } | null = null;
let workbookCache: WorkbookScorecard | null = null;
let uploadedWorkbook: WorkbookScorecard | null = null;

export function getWorkbookSnapshot(): WorkbookScorecard {
  if (uploadedWorkbook) return uploadedWorkbook;
  if (!workbookCache) workbookCache = loadDefaultWorkbook();
  return workbookCache;
}

export function setUploadedWorkbook(parsed: WorkbookScorecard): void {
  uploadedWorkbook = parsed;
  publicCache = null;
}

function weekValue(
  live: number | null | undefined,
  workbook: number | null | undefined,
  sample: number,
  liveEnabled: boolean,
): { value: number; source: MetricSource } {
  if (liveEnabled && live != null && Number.isFinite(live)) {
    return { value: live, source: "live" };
  }
  if (workbook != null && Number.isFinite(workbook)) {
    return { value: workbook, source: "workbook" };
  }
  return { value: sample, source: "sample" };
}

function card(input: {
  id: string;
  thresholds: KpiThreshold[];
  weekValue: number | null;
  qtdValue: number | null;
  weeksElapsed: number;
  source: MetricSource;
  helper?: string;
}): KpiCard {
  const threshold = thresholdById(input.thresholds, input.id);
  const qtdTarget = paceTarget(threshold, input.weeksElapsed);
  return {
    id: threshold.id,
    section: threshold.section,
    name: threshold.name,
    format: threshold.format,
    betterIf: threshold.betterIf,
    weekValue: input.weekValue,
    qtdValue: input.qtdValue,
    weekTarget: threshold.weeklyTarget,
    qtdTarget,
    weekTone: stoplightFor(input.weekValue, threshold),
    qtdTone: stoplightFor(
      threshold.format === "percent" ? input.qtdValue : input.qtdValue,
      {
        ...threshold,
        greenAt: threshold.format === "percent" ? threshold.greenAt : qtdTarget,
        redAt:
          threshold.format === "percent" || threshold.redAt == null || threshold.weeklyTarget == null
            ? threshold.redAt
            : threshold.redAt * Math.max(1, input.weeksElapsed),
      },
    ),
    weekGauge: gaugePercent(input.weekValue, threshold.weeklyTarget, threshold.betterIf),
    qtdGauge: gaugePercent(
      input.qtdValue,
      threshold.format === "percent" ? threshold.weeklyTarget : qtdTarget,
      threshold.betterIf,
    ),
    source: input.source,
    helper: input.helper,
  };
}

function hoursPct(actual: number | null, budget: number | null): number | null {
  if (actual == null || budget == null || budget <= 0) return null;
  return actual / budget;
}

export async function buildPublicQ1Scorecard(options?: {
  refresh?: boolean;
  now?: Date;
}): Promise<PublicQ1Payload> {
  const now = options?.now ?? new Date();
  if (!options?.refresh && publicCache && publicCache.expiresAt > Date.now()) {
    return publicCache.payload;
  }

  const week = currentScorecardWeek(now);
  const qtd = q1ToDateRange(now);
  const rawWorkbook = getWorkbookSnapshot();
  const grantKey = process.env.JOBTREAD_GRANT_KEY?.trim();
  let liveWeek: LivePeriodMetrics | null = null;
  let liveQtd: LivePeriodMetrics | null = null;
  let liveOk = false;

  if (grantKey) {
    try {
      [liveWeek, liveQtd] = await Promise.all([
        fetchLivePeriod(grantKey, week.start, week.end > qtd.end ? qtd.end : week.end),
        fetchLivePeriod(grantKey, qtd.start, qtd.end < qtd.start ? qtd.start : qtd.end),
      ]);
      liveOk = true;
    } catch (error) {
      const message = error instanceof Error ? error.message : "unknown error";
      console.error("Live Q1 JobTread metrics failed; using workbook/sample.", message);
    }
  }

  const overlaySample = !liveOk && rawWorkbook.filledWeekCells === 0;
  const workbook = overlaySample ? sampleWorkbookOverlay(rawWorkbook) : rawWorkbook;
  const weekIndex = Math.max(0, (week.index || 1) - 1);
  const wb = (id: string) => workbook.weeks[id]?.[weekIndex] ?? null;
  const qtdSum = (id: string) => qtdFromWeeks(workbook.weeks[id], qtd.weeksElapsed, "sum");

  const leads = weekValue(liveWeek?.weeklyLeads, overlaySample ? null : wb("weeklyLeads"), SAMPLE_WEEK.weeklyLeads, liveOk);
  const sfSold = weekValue(liveWeek?.sfSold, overlaySample ? null : wb("sfSold"), SAMPLE_WEEK.sfSold, liveOk);
  const resWon = weekValue(liveWeek?.resWon, overlaySample ? null : wb("resWon"), SAMPLE_WEEK.resWon, liveOk);
  const resSent = weekValue(liveWeek?.resSent, overlaySample ? null : wb("resSent"), SAMPLE_WEEK.resSent, liveOk);
  const resWonCount = weekValue(liveWeek?.resWonCount, overlaySample ? null : wb("resWonCount"), SAMPLE_WEEK.resWonCount, liveOk);
  const commWon = weekValue(liveWeek?.commWon, overlaySample ? null : wb("commWon"), SAMPLE_WEEK.commWon, liveOk);
  const commSent = weekValue(liveWeek?.commSent, overlaySample ? null : wb("commSent"), SAMPLE_WEEK.commSent, liveOk);
  const commWonCount = weekValue(liveWeek?.commWonCount, overlaySample ? null : wb("commWonCount"), SAMPLE_WEEK.commWonCount, liveOk);
  const sfLaid = weekValue(null, overlaySample ? null : wb("sfLaid"), SAMPLE_WEEK.sfLaid, false);
  const hoursActual = weekValue(liveWeek?.hoursActual, overlaySample ? null : wb("hoursActual"), SAMPLE_WEEK.hoursActual, liveOk);
  const hoursBudget = weekValue(null, overlaySample ? null : wb("hoursBudget"), SAMPLE_WEEK.hoursBudget, false);
  const callbacks = weekValue(liveWeek?.callbacks, overlaySample ? null : wb("callbacks"), SAMPLE_WEEK.callbacks, liveOk);
  const production = weekValue(liveWeek?.productionBilled, overlaySample ? null : wb("productionBilled"), SAMPLE_WEEK.productionBilled, liveOk);
  const deposits = weekValue(liveWeek?.depositBilled, overlaySample ? null : wb("depositBilled"), SAMPLE_WEEK.depositBilled, liveOk);
  const collected = weekValue(liveWeek?.collected, overlaySample ? null : wb("collected"), SAMPLE_WEEK.collected, liveOk);

  const hoursWeek = hoursPct(hoursActual.value, hoursBudget.value);
  const hoursQtd = hoursPct(
    liveOk ? liveQtd?.hoursActual ?? hoursActual.value : qtdSum("hoursActual") ?? hoursActual.value,
    qtdSum("hoursBudget") ?? hoursBudget.value,
  );

  const cards: KpiCard[] = [
    card({ id: "weeklyLeads", thresholds: workbook.thresholds, weekValue: leads.value, qtdValue: liveOk ? liveQtd?.weeklyLeads ?? leads.value : qtdSum("weeklyLeads") ?? leads.value, weeksElapsed: qtd.weeksElapsed, source: leads.source }),
    card({ id: "sfSold", thresholds: workbook.thresholds, weekValue: sfSold.value, qtdValue: liveOk ? liveQtd?.sfSold ?? sfSold.value : qtdSum("sfSold") ?? sfSold.value, weeksElapsed: qtd.weeksElapsed, source: sfSold.source }),
    card({ id: "resWon", thresholds: workbook.thresholds, weekValue: resWon.value, qtdValue: liveOk ? liveQtd?.resWon ?? resWon.value : qtdSum("resWon") ?? resWon.value, weeksElapsed: qtd.weeksElapsed, source: resWon.source }),
    card({ id: "resSent", thresholds: workbook.thresholds, weekValue: resSent.value, qtdValue: liveOk ? liveQtd?.resSent ?? resSent.value : qtdSum("resSent") ?? resSent.value, weeksElapsed: qtd.weeksElapsed, source: resSent.source, helper: `${resWonCount.value} won this week` }),
    card({ id: "resWonCount", thresholds: workbook.thresholds, weekValue: resWonCount.value, qtdValue: liveOk ? liveQtd?.resWonCount ?? resWonCount.value : qtdSum("resWonCount") ?? resWonCount.value, weeksElapsed: qtd.weeksElapsed, source: resWonCount.source }),
    card({ id: "commWon", thresholds: workbook.thresholds, weekValue: commWon.value, qtdValue: liveOk ? liveQtd?.commWon ?? commWon.value : qtdSum("commWon") ?? commWon.value, weeksElapsed: qtd.weeksElapsed, source: commWon.source }),
    card({ id: "commSent", thresholds: workbook.thresholds, weekValue: commSent.value, qtdValue: liveOk ? liveQtd?.commSent ?? commSent.value : qtdSum("commSent") ?? commSent.value, weeksElapsed: qtd.weeksElapsed, source: commSent.source, helper: `${commWonCount.value} won this week` }),
    card({ id: "commWonCount", thresholds: workbook.thresholds, weekValue: commWonCount.value, qtdValue: liveOk ? liveQtd?.commWonCount ?? commWonCount.value : qtdSum("commWonCount") ?? commWonCount.value, weeksElapsed: qtd.weeksElapsed, source: commWonCount.source }),
    card({ id: "sfLaid", thresholds: workbook.thresholds, weekValue: sfLaid.value, qtdValue: qtdSum("sfLaid") ?? sfLaid.value, weeksElapsed: qtd.weeksElapsed, source: sfLaid.source, helper: "From scorecard workbook / manual entry" }),
    card({ id: "hoursPct", thresholds: workbook.thresholds, weekValue: hoursWeek, qtdValue: hoursQtd, weeksElapsed: qtd.weeksElapsed, source: hoursActual.source, helper: `${hoursActual.value} actual / ${hoursBudget.value} budget hrs` }),
    card({ id: "callbacks", thresholds: workbook.thresholds, weekValue: callbacks.value, qtdValue: liveOk ? liveQtd?.callbacks ?? callbacks.value : qtdSum("callbacks") ?? callbacks.value, weeksElapsed: qtd.weeksElapsed, source: callbacks.source, helper: "Lower is better" }),
    card({ id: "productionBilled", thresholds: workbook.thresholds, weekValue: production.value, qtdValue: liveOk ? liveQtd?.productionBilled ?? production.value : qtdSum("productionBilled") ?? production.value, weeksElapsed: qtd.weeksElapsed, source: production.source }),
    card({ id: "depositBilled", thresholds: workbook.thresholds, weekValue: deposits.value, qtdValue: liveOk ? liveQtd?.depositBilled ?? deposits.value : qtdSum("depositBilled") ?? deposits.value, weeksElapsed: qtd.weeksElapsed, source: deposits.source }),
    card({ id: "collected", thresholds: workbook.thresholds, weekValue: collected.value, qtdValue: liveOk ? liveQtd?.collected ?? collected.value : qtdSum("collected") ?? collected.value, weeksElapsed: qtd.weeksElapsed, source: collected.source }),
  ];

  const sourcesUsed = new Set(cards.map((item) => item.source));
  const mode = liveOk && sourcesUsed.has("live") && sourcesUsed.size === 1
    ? "live"
    : liveOk
      ? "mixed"
      : "sample";
  const statusLabel = liveOk
    ? mode === "live"
      ? "Live JobTread"
      : "Live JobTread + Scorecard workbook"
    : "Sample Data — Add JOBTREAD_GRANT_KEY for Live JobTread";

  const payload: PublicQ1Payload = {
    mode,
    statusLabel,
    generatedAt: now.toISOString(),
    timezone: "America/New_York",
    weekLabel: formatWeekEndingLabel(week.start, week.end),
    weekEnding: week.end,
    qtdLabel: qtd.weeksElapsed === 0 ? "Q1 starts W.E. Jan 1" : `Q1 to date · ${qtd.weeksElapsed} week${qtd.weeksElapsed === 1 ? "" : "s"}`,
    weeksElapsed: qtd.weeksElapsed,
    salesMix: { commercial: 0.76, residential: 0.24 },
    annualPace: 4_200_000,
    cards,
    sources: {
      leads: leads.source,
      sales: resWon.source,
      operations: callbacks.source,
      billing: collected.source,
    },
  };

  publicSafeJson(payload);
  publicCache = { expiresAt: Date.now() + CACHE_MS, payload };
  return payload;
}

export function q1WeekHeaders() {
  return q1Weeks();
}
